/*
 * Copyright 2025 Museum-Experiment-XR-VR contributors
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
package com.experiment.jetpackxr.personalmuseum.util

import android.os.Handler
import android.os.Looper
import androidx.xr.runtime.math.Pose
import androidx.xr.runtime.math.Quaternion
import androidx.xr.runtime.math.Vector3
import androidx.xr.scenecore.GltfModelEntity
import androidx.xr.scenecore.InputEvent
import androidx.xr.scenecore.InputEvent.Action
import java.util.function.Consumer
import kotlin.math.abs

/** Interaction mode for a single-pointer drag on a manipulated entity. */
enum class ManipulationMode {
    /** Drag to rotate the entity freely around its pitch and yaw axes. */
    ROTATE,

    /** Drag to grab and translate the entity across the view plane. */
    MOVE
}

/**
 * Immersive 3D object manipulation for a [GltfModelEntity], implemented as an input event listener
 * for an InteractableComponent.
 *
 * Supported interactions:
 * - Single-pointer drag in [ManipulationMode.ROTATE]: free rotation, horizontal drag yaws the
 *   entity and vertical drag pitches it (pitch clamped to +/-89 degrees).
 * - Single-pointer drag in [ManipulationMode.MOVE]: grab and translate the entity across the
 *   plane facing the pointer at grab time.
 * - Two-pointer pinch (e.g. both hands): uniform scale, proportional to the separation of the
 *   two pointer rays measured on the plane through the entity center.
 * - Release inertia: fling a rotation or a translation and it keeps moving with exponential
 *   friction until it settles.
 */
class EntityManipulationHandler(
    var mode: ManipulationMode = ManipulationMode.ROTATE,
    /** Rate at which to rotate the entity in degrees / meter dragged. */
    private val degreesPerMeter: Float = 200.0f,
    private val minScale: Float = 0.05f,
    private val maxScale: Float = 5.0f,
) : Consumer<InputEvent> {

    companion object {
        private const val EPSILON = 0.001f
        private const val INERTIA_FRAME_MS = 16L
        /** Fraction of velocity lost per second while coasting. */
        private const val FRICTION = 4.0f
        private const val MIN_ANGULAR_VELOCITY = 10.0f
        private const val MIN_LINEAR_VELOCITY = 0.05f
        private const val MIN_FLING_ANGULAR_VELOCITY = 60.0f
        private const val MIN_FLING_LINEAR_VELOCITY = 0.3f
        private const val MAX_PITCH_DEGREES = 89.0f
    }

    private data class PointerRay(val origin: Vector3, val direction: Vector3)

    private var entity: GltfModelEntity? = null
    private var defaultPose: Pose = Pose.Identity
    private var defaultScale: Float = 1.0f

    // Single-pointer drag state.
    private var dragging = false
    private var dragPlanePoint: Vector3 = Vector3.Zero
    private var dragPlaneNormal: Vector3 = Vector3.Forward
    private var dragStartPoint: Vector3 = Vector3.Zero
    private var dragStartTranslation: Vector3 = Vector3.Zero
    private var dragStartEuler: Vector3 = Vector3.Zero

    // Two-pointer scale state.
    private val activePointers = mutableMapOf<InputEvent.Pointer, PointerRay>()
    private var scaling = false
    private var scaleStartDistance = 0.0f
    private var scaleStartScale = 1.0f

    // Release inertia state.
    private var lastMoveTimestamp = 0L
    private var lastYaw = 0.0f
    private var lastPitch = 0.0f
    private var lastTranslation: Vector3 = Vector3.Zero
    private var yawVelocity = 0.0f
    private var pitchVelocity = 0.0f
    private var translationVelocity: Vector3 = Vector3.Zero

    private val mainHandler = Handler(Looper.getMainLooper())
    private var inertiaLastTimestamp = 0L
    private val inertiaRunnable = object : Runnable {
        override fun run() = stepInertia()
    }

    /** Attaches a new entity to manipulate, capturing its current pose and scale for reset. */
    fun attach(target: GltfModelEntity?) {
        cancelInteraction()
        entity = target
        if (target != null) {
            defaultPose = target.getPose()
            defaultScale = target.getScale()
        }
    }

    /** Restores the entity to the pose and scale it had when [attach] was called. */
    fun reset() {
        cancelInteraction()
        entity?.let {
            it.setPose(defaultPose)
            it.setScale(defaultScale)
        }
    }

    /** Cancels any ongoing drag, scale gesture or inertia, e.g. when the mode changes. */
    fun cancelInteraction() {
        stopInertia()
        dragging = false
        scaling = false
        activePointers.clear()
        yawVelocity = 0.0f
        pitchVelocity = 0.0f
        translationVelocity = Vector3.Zero
    }

    override fun accept(inputEvent: InputEvent) {
        when (inputEvent.action) {
            Action.DOWN -> onDown(inputEvent)
            Action.MOVE -> onMove(inputEvent)
            Action.UP, Action.CANCEL -> onUp(inputEvent)
            else -> {}
        }
    }

    private fun onDown(event: InputEvent) {
        stopInertia()
        activePointers[event.pointerType] = PointerRay(event.origin, event.direction)

        if (activePointers.size >= 2) {
            // A second pointer means a pinch scale gesture, not a drag.
            dragging = false
            startScaleGesture()
            return
        }

        val target = entity ?: return
        val planeNormal = -event.direction.toNormalized()
        val startPoint = intersectRayWithPlane(
            event.origin,
            event.direction,
            target.getPose().translation,
            planeNormal
        ) ?: return

        dragPlanePoint = target.getPose().translation
        dragPlaneNormal = planeNormal
        dragStartPoint = startPoint
        dragStartTranslation = target.getPose().translation
        dragStartEuler = target.getPose().rotation.eulerAngles
        lastTranslation = dragStartTranslation
        lastYaw = dragStartEuler.y
        lastPitch = dragStartEuler.x
        lastMoveTimestamp = event.timestamp
        yawVelocity = 0.0f
        pitchVelocity = 0.0f
        translationVelocity = Vector3.Zero
        dragging = true
    }

    private fun onMove(event: InputEvent) {
        activePointers[event.pointerType]?.let {
            activePointers[event.pointerType] = PointerRay(event.origin, event.direction)
        }

        if (activePointers.size >= 2) {
            updateScaleGesture()
            return
        }
        if (!dragging) return
        val target = entity ?: return

        val currentPoint = intersectRayWithPlane(
            event.origin,
            event.direction,
            dragPlanePoint,
            dragPlaneNormal
        ) ?: return
        val totalDelta = currentPoint - dragStartPoint

        when (mode) {
            ManipulationMode.ROTATE -> {
                val newYaw = dragStartEuler.y - totalDelta.x * degreesPerMeter
                val newPitch = (dragStartEuler.x + totalDelta.y * degreesPerMeter)
                    .coerceIn(-MAX_PITCH_DEGREES, MAX_PITCH_DEGREES)
                target.setPose(
                    Pose(
                        target.getPose().translation,
                        Quaternion.fromEulerAngles(newPitch, newYaw, dragStartEuler.z)
                    )
                )
                updateAngularVelocity(event.timestamp, newYaw, newPitch)
            }
            ManipulationMode.MOVE -> {
                val newTranslation = dragStartTranslation + totalDelta
                target.setPose(Pose(newTranslation, target.getPose().rotation))
                updateTranslationVelocity(event.timestamp, newTranslation)
            }
        }
    }

    private fun onUp(event: InputEvent) {
        activePointers.remove(event.pointerType)
        if (activePointers.size < 2) {
            scaling = false
        }
        if (!dragging) return
        dragging = false

        if (mode == ManipulationMode.ROTATE) {
            if (abs(yawVelocity) > MIN_FLING_ANGULAR_VELOCITY ||
                abs(pitchVelocity) > MIN_FLING_ANGULAR_VELOCITY
            ) {
                startInertia()
            }
        } else if (translationVelocity.length > MIN_FLING_LINEAR_VELOCITY) {
            startInertia()
        }
    }

    private fun updateAngularVelocity(timestamp: Long, newYaw: Float, newPitch: Float) {
        val dt = (timestamp - lastMoveTimestamp) / 1000.0f
        if (dt > 0.001f) {
            yawVelocity = (newYaw - lastYaw) / dt
            pitchVelocity = (newPitch - lastPitch) / dt
        }
        lastYaw = newYaw
        lastPitch = newPitch
        lastMoveTimestamp = timestamp
    }

    private fun updateTranslationVelocity(timestamp: Long, newTranslation: Vector3) {
        val dt = (timestamp - lastMoveTimestamp) / 1000.0f
        if (dt > 0.001f) {
            translationVelocity = (newTranslation - lastTranslation) / dt
        }
        lastTranslation = newTranslation
        lastMoveTimestamp = timestamp
    }

    private fun startScaleGesture() {
        val target = entity ?: return
        val distance = pointerSeparation() ?: return
        scaleStartDistance = distance
        scaleStartScale = target.getScale()
        scaling = true
    }

    private fun updateScaleGesture() {
        if (!scaling) {
            startScaleGesture()
            if (!scaling) return
        }
        val target = entity ?: return
        val distance = pointerSeparation() ?: return
        if (scaleStartDistance < EPSILON) return
        val ratio = distance / scaleStartDistance
        target.setScale((scaleStartScale * ratio).coerceIn(minScale, maxScale))
    }

    /**
     * Distance between the two active pointer rays, measured where they pierce the plane through
     * the entity center facing the pointers. Falls back to the distance between the ray origins
     * (e.g. the hands) when the rays are parallel to that plane.
     */
    private fun pointerSeparation(): Float? {
        val target = entity ?: return null
        val iterator = activePointers.values.iterator()
        if (!iterator.hasNext()) return null
        val first = iterator.next()
        if (!iterator.hasNext()) return null
        val second = iterator.next()

        val center = target.getPose().translation
        val normal = (first.direction.toNormalized() + second.direction.toNormalized()).toNormalized()
        val firstPoint = intersectRayWithPlane(first.origin, first.direction, center, normal)
        val secondPoint = intersectRayWithPlane(second.origin, second.direction, center, normal)
        if (firstPoint != null && secondPoint != null) {
            return (firstPoint - secondPoint).length
        }

        val originDistance = (first.origin - second.origin).length
        return if (originDistance > EPSILON) originDistance else null
    }

    private fun intersectRayWithPlane(
        rayOrigin: Vector3,
        rayDirection: Vector3,
        planePoint: Vector3,
        planeNormal: Vector3
    ): Vector3? {
        val dirDotN = rayDirection dot planeNormal
        if (abs(dirDotN) < EPSILON) {
            return null
        }
        val t = ((planePoint - rayOrigin) dot planeNormal) / dirDotN
        if (t <= 0.0f) {
            return null
        }
        return rayDirection * t + rayOrigin
    }

    private fun startInertia() {
        stopInertia()
        inertiaLastTimestamp = System.currentTimeMillis()
        mainHandler.postDelayed(inertiaRunnable, INERTIA_FRAME_MS)
    }

    private fun stopInertia() {
        mainHandler.removeCallbacks(inertiaRunnable)
    }

    private fun stepInertia() {
        val target = entity ?: return
        val now = System.currentTimeMillis()
        val dt = ((now - inertiaLastTimestamp) / 1000.0f).coerceIn(0.001f, 0.1f)
        inertiaLastTimestamp = now
        val friction = (1.0f - FRICTION * dt).coerceAtLeast(0.0f)

        if (mode == ManipulationMode.ROTATE) {
            if (abs(yawVelocity) < MIN_ANGULAR_VELOCITY && abs(pitchVelocity) < MIN_ANGULAR_VELOCITY) {
                stopInertia()
                return
            }
            val euler = target.getPose().rotation.eulerAngles
            val newYaw = euler.y + yawVelocity * dt
            val newPitch = (euler.x + pitchVelocity * dt)
                .coerceIn(-MAX_PITCH_DEGREES, MAX_PITCH_DEGREES)
            target.setPose(
                Pose(
                    target.getPose().translation,
                    Quaternion.fromEulerAngles(newPitch, newYaw, euler.z)
                )
            )
            yawVelocity *= friction
            pitchVelocity *= friction
        } else {
            if (translationVelocity.length < MIN_LINEAR_VELOCITY) {
                stopInertia()
                return
            }
            target.setPose(
                Pose(target.getPose().translation + translationVelocity * dt, target.getPose().rotation)
            )
            translationVelocity *= friction
        }

        mainHandler.postDelayed(inertiaRunnable, INERTIA_FRAME_MS)
    }
}

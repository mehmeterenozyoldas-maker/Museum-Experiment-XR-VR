import * as xb from 'xrblocks';
import { MuseumExperience } from './museum/MuseumExperience';

document.addEventListener('DOMContentLoaded', () => {
  const options = new xb.Options();
  options.enableHands();
  options.enableReticles();

  xb.add(new MuseumExperience());
  void xb.init(options);
});

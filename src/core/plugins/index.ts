import { fieldRegistry } from '../registry.ts';
import {
  shortTextPlugin,
  longTextPlugin,
  emailPlugin,
  phonePlugin,
  urlPlugin,
  numberPlugin,
} from './textPlugins.tsx';
import {
  radioPlugin,
  checkboxPlugin,
  selectPlugin,
  ratingPlugin,
  npsPlugin,
} from './choicePlugins.tsx';
import {
  datePlugin,
  timePlugin,
  filePlugin,
  signaturePlugin,
  consentPlugin,
  paymentPlugin,
  headingPlugin,
} from './advancedPlugins.tsx';
import { paragraphPlugin, dividerPlugin, hiddenPlugin } from './structurePlugins.tsx';

export function registerAllFieldPlugins(): void {
  const plugins = [
    shortTextPlugin,
    longTextPlugin,
    emailPlugin,
    phonePlugin,
    urlPlugin,
    numberPlugin,
    radioPlugin,
    checkboxPlugin,
    selectPlugin,
    ratingPlugin,
    npsPlugin,
    datePlugin,
    timePlugin,
    filePlugin,
    signaturePlugin,
    consentPlugin,
    paymentPlugin,
    headingPlugin,
    paragraphPlugin,
    dividerPlugin,
    hiddenPlugin,
  ];
  for (const p of plugins) {
    fieldRegistry.register(p);
  }
}

registerAllFieldPlugins();

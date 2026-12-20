export {
  SIMPLE_BOX_THEME,
  createSimpleNodePlugin,
  simpleContent,
  type SimpleNodePluginOptions,
  type SimplePersonContext,
} from './simple.js';

export {
  DETAILED_FAMILY_BOX_THEME,
  DETAILED_PERSON_BOX_THEME,
  createDetailedNodePlugin,
  detailedFamilyContent,
  detailedPersonContent,
  type DetailedFamilyContext,
  type DetailedNodePluginOptions,
  type DetailedPersonContext,
  type HidePersonBadgePredicate,
} from './detailed.js';

export {
  DEFAULT_CIRCLE_THEME,
  createCircleNodePlugin,
  defaultCircleLabel,
  type CircleNodePluginOptions,
  type CircleSpecificTheme,
  type CircleTheme,
} from './circle.js';

export {
  DEFAULT_FANCY_THEME,
  createFancyBranchLayer,
  createFancyConfig,
  createFancyLeavesLayer,
  createFancySkyGrassLayer,
  createFancyTrunkLayer,
  type CreateFancyConfigOptions,
  type FancySpecificTheme,
  type FancyTheme,
} from './fancy.js';

export {
  DARK_GENERATION_PALETTE,
  DARK_SEX_PALETTE,
  DEFAULT_GENERATION_PALETTE,
  DEFAULT_SEX_PALETTE,
  generationScheme,
  quayScheme,
  sexScheme,
  type SexSchemeOptions,
} from './schemes.js';

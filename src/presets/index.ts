export {
  DARK_SIMPLE_BOX_THEME,
  SIMPLE_BOX_THEME,
  createSimpleNodePlugin,
  simpleContent,
  type SimpleNodePluginOptions,
  type SimplePersonContext,
} from './simple.js';

export {
  DARK_DETAILED_FAMILY_BOX_THEME,
  DARK_DETAILED_PERSON_BOX_THEME,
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
  DARK_CIRCLE_THEME,
  DEFAULT_CIRCLE_THEME,
  createCircleNodePlugin,
  defaultCircleLabel,
  type CircleNodePluginOptions,
  type CircleSpecificTheme,
  type CircleTheme,
} from './circle.js';

export {
  DARK_FANCY_THEME,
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
  DARK_FANCY_V2_THEME,
  DEFAULT_FANCY_V2_NODE_THEME,
  DEFAULT_FANCY_V2_THEME,
  createFancyV2BackgroundLayer,
  createFancyV2BranchLayer,
  createFancyV2Config,
  createFancyV2LeavesLayer,
  createFancyV2NodePlugin,
  createFancyV2TitleLayer,
  createFancyV2TrunkLayer,
  formatFancyV2Years,
  type CreateFancyV2ConfigOptions,
  type FancyV2NodePluginOptions,
  type FancyV2NodeSpecificTheme,
  type FancyV2NodeTheme,
  type FancyV2SpecificTheme,
  type FancyV2Theme,
} from './fancy-v2.js';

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

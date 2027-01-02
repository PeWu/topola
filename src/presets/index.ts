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
  DARK_BOTANICAL_THEME,
  DEFAULT_BOTANICAL_NODE_THEME,
  DEFAULT_BOTANICAL_THEME,
  createBotanicalBackgroundLayer,
  createBotanicalBranchLayer,
  createBotanicalConfig,
  createBotanicalLeavesLayer,
  createBotanicalNodePlugin,
  createBotanicalTitleLayer,
  createBotanicalTrunkLayer,
  formatBotanicalYears,
  type CreateBotanicalConfigOptions,
  type BotanicalNodePluginOptions,
  type BotanicalNodeSpecificTheme,
  type BotanicalNodeTheme,
  type BotanicalSpecificTheme,
  type BotanicalTheme,
} from './botanical.js';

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

export {
  DARK_IMPLEX_THEME,
  DEFAULT_IMPLEX_THEME,
  createImplexLayer,
  findDuplicateGroups,
  type ImplexBadgeClickInfo,
  type ImplexDuplicateGroup,
  type ImplexLayerOptions,
  type ImplexOccurrence,
  type ImplexSpecificTheme,
  type ImplexTheme,
} from './implex.js';

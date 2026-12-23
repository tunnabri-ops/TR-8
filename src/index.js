'use strict';

const { CATEGORIES, RECIPES, listRecipes, getRecipe } = require('./recipes');
const {
  EASINGS, cubicBezier, sampleEasing, easingSvgPath, easingSvg, resolveEasing,
} = require('./easing');
const { generateCss, generateDemoHtml, recipeCss } = require('./generate');
const { validateRecipe } = require('./validate');
const { recommendTiming } = require('./recommend');

module.exports = {
  CATEGORIES,
  RECIPES,
  EASINGS,
  listRecipes,
  getRecipe,
  cubicBezier,
  sampleEasing,
  easingSvgPath,
  easingSvg,
  resolveEasing,
  generateCss,
  generateDemoHtml,
  recipeCss,
  validateRecipe,
  recommendTiming,
};

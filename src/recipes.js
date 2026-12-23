'use strict';

// Built-in transition recipe catalogue. Every recipe is plain data:
// what changes (from -> to, or keyframe stops), how long it takes,
// which easing it uses, what triggers it, and what happens instead
// when the user prefers reduced motion. The generators turn this
// data into CSS; nothing here is hand-written CSS text.
//
// trigger: 'class'  -> toggled by adding .is-active
//          'hover'  -> :hover / :focus-visible
//          'active' -> :active (press)
//          'auto'   -> keyframe animation runs when the class is present
// reduced.strategy: 'fade'    -> keep a short opacity fade only
//                   'instant' -> jump straight to the end state
//                   'static'  -> no animation, end state shown

const CATEGORIES = ['entrance', 'exit', 'layout', 'feedback', 'overlay', 'loading', 'navigation'];

const RECIPES = [
  {
    id: 'fade-in', name: 'Fade In', category: 'entrance',
    description: 'Opacity-only entrance for content that should not move.',
    duration: 240, easing: 'ease-out', trigger: 'class', kind: 'transition',
    properties: ['opacity'],
    from: { opacity: '0' }, to: { opacity: '1' },
    reduced: { strategy: 'fade', duration: 120 },
  },
  {
    id: 'slide-up', name: 'Slide Up', category: 'entrance',
    description: 'Rises 16px while fading in; the default list/card entrance.',
    duration: 320, easing: 'out-quart', trigger: 'class', kind: 'transition',
    properties: ['opacity', 'transform'],
    from: { opacity: '0', transform: 'translateY(16px)' },
    to: { opacity: '1', transform: 'translateY(0)' },
    reduced: { strategy: 'fade', duration: 120 },
  },
  {
    id: 'slide-down', name: 'Slide Down', category: 'entrance',
    description: 'Drops in from above, for banners and dropdown panels.',
    duration: 280, easing: 'out-cubic', trigger: 'class', kind: 'transition',
    properties: ['opacity', 'transform'],
    from: { opacity: '0', transform: 'translateY(-12px)' },
    to: { opacity: '1', transform: 'translateY(0)' },
    reduced: { strategy: 'fade', duration: 120 },
  },
  {
    id: 'scale-in', name: 'Scale In', category: 'entrance',
    description: 'Grows from 96% with a fade; subtle pop for cards and menus.',
    duration: 220, easing: 'out-quart', trigger: 'class', kind: 'transition',
    properties: ['opacity', 'transform'],
    from: { opacity: '0', transform: 'scale(0.96)' },
    to: { opacity: '1', transform: 'scale(1)' },
    reduced: { strategy: 'fade', duration: 120 },
  },
  {
    id: 'blur-in', name: 'Blur In', category: 'entrance',
    description: 'Sharpens from an 8px blur; use sparingly, filter is costly.',
    duration: 400, easing: 'ease-out', trigger: 'class', kind: 'transition',
    properties: ['opacity', 'filter'],
    from: { opacity: '0', filter: 'blur(8px)' },
    to: { opacity: '1', filter: 'blur(0)' },
    reduced: { strategy: 'fade', duration: 120 },
  },
  {
    id: 'flip-in', name: 'Flip In', category: 'entrance',
    description: 'Rotates in around the horizontal axis with perspective.',
    duration: 450, easing: 'out-cubic', trigger: 'class', kind: 'transition',
    properties: ['opacity', 'transform'],
    from: { opacity: '0', transform: 'perspective(600px) rotateX(70deg)' },
    to: { opacity: '1', transform: 'perspective(600px) rotateX(0deg)' },
    extra: { 'transform-origin': 'top center', 'backface-visibility': 'hidden' },
    reduced: { strategy: 'fade', duration: 120 },
  },
  {
    id: 'stagger-list', name: 'Stagger List', category: 'entrance',
    description: 'List items rise one after another; set --i per item (0, 1, 2...).',
    duration: 360, easing: 'out-quart', trigger: 'class', kind: 'transition',
    properties: ['opacity', 'transform'],
    from: { opacity: '0', transform: 'translateY(10px)' },
    to: { opacity: '1', transform: 'translateY(0)' },
    delayStep: 45,
    reduced: { strategy: 'fade', duration: 100 },
  },
  {
    id: 'fade-out', name: 'Fade Out', category: 'exit',
    description: 'Quick opacity exit; remove from layout after it ends.',
    duration: 180, easing: 'ease-in', trigger: 'class', kind: 'transition',
    properties: ['opacity'],
    from: { opacity: '1' }, to: { opacity: '0' },
    reduced: { strategy: 'instant' },
  },
  {
    id: 'accordion', name: 'Accordion Height', category: 'layout',
    description: 'Expands to natural height via the grid-template-rows 0fr to 1fr technique; wrap content in one child with overflow hidden.',
    duration: 300, easing: 'gentle', trigger: 'class', kind: 'transition',
    properties: ['grid-template-rows', 'opacity'],
    from: { 'grid-template-rows': '0fr', opacity: '0' },
    to: { 'grid-template-rows': '1fr', opacity: '1' },
    extra: { display: 'grid' },
    reduced: { strategy: 'instant' },
  },
  {
    id: 'drawer', name: 'Drawer', category: 'navigation',
    description: 'Side panel slides in from the left edge.',
    duration: 340, easing: 'snap', trigger: 'class', kind: 'transition',
    properties: ['transform'],
    from: { transform: 'translateX(-100%)' },
    to: { transform: 'translateX(0)' },
    reduced: { strategy: 'instant' },
  },
  {
    id: 'page-fade', name: 'Page Fade', category: 'navigation',
    description: 'Whole-view cross-fade for route changes.',
    duration: 260, easing: 'ease-in-out', trigger: 'class', kind: 'transition',
    properties: ['opacity'],
    from: { opacity: '0' }, to: { opacity: '1' },
    reduced: { strategy: 'fade', duration: 100 },
  },
  {
    id: 'modal-pop', name: 'Modal Pop', category: 'overlay',
    description: 'Dialog scales up from 95% with a slight overshoot.',
    duration: 260, easing: 'out-back', trigger: 'class', kind: 'transition',
    properties: ['opacity', 'transform'],
    from: { opacity: '0', transform: 'scale(0.95) translateY(8px)' },
    to: { opacity: '1', transform: 'scale(1) translateY(0)' },
    reduced: { strategy: 'fade', duration: 120 },
  },
  {
    id: 'toast-slide', name: 'Toast Slide', category: 'overlay',
    description: 'Notification slides in from the right edge.',
    duration: 320, easing: 'out-expo', trigger: 'class', kind: 'transition',
    properties: ['opacity', 'transform'],
    from: { opacity: '0', transform: 'translateX(24px)' },
    to: { opacity: '1', transform: 'translateX(0)' },
    reduced: { strategy: 'fade', duration: 120 },
  },
  {
    id: 'tooltip', name: 'Tooltip', category: 'overlay',
    description: 'Small label fades and settles 4px on hover or focus.',
    duration: 160, easing: 'ease-out', trigger: 'hover', kind: 'transition',
    properties: ['opacity', 'transform', 'visibility'],
    from: { opacity: '0', transform: 'translateY(4px)', visibility: 'hidden' },
    to: { opacity: '1', transform: 'translateY(0)', visibility: 'visible' },
    reduced: { strategy: 'fade', duration: 80 },
  },
  {
    id: 'skeleton-shimmer', name: 'Skeleton Shimmer', category: 'loading',
    description: 'Looping highlight sweep for placeholder blocks.',
    duration: 1400, easing: 'linear', trigger: 'auto', kind: 'keyframes',
    properties: ['background-position'],
    extra: {
      'background-image': 'linear-gradient(100deg, #e5e7eb 40%, #f3f4f6 50%, #e5e7eb 60%)',
      'background-size': '200% 100%',
    },
    stops: [
      { offset: '0%', props: { 'background-position': '120% 0' } },
      { offset: '100%', props: { 'background-position': '-80% 0' } },
    ],
    iteration: 'infinite',
    reduced: { strategy: 'static' },
  },
  {
    id: 'progress-fill', name: 'Progress Fill', category: 'loading',
    description: 'Bar fills by scaling on X; set the target with --value (0 to 1).',
    duration: 600, easing: 'out-quart', trigger: 'class', kind: 'transition',
    properties: ['transform'],
    from: { transform: 'scaleX(0)' },
    to: { transform: 'scaleX(var(--value, 1))' },
    extra: { 'transform-origin': 'left center' },
    reduced: { strategy: 'instant' },
  },
  {
    id: 'underline-grow', name: 'Underline Grow', category: 'feedback',
    description: 'Link underline sweeps in from the left on hover/focus. Apply to the link; the bar is its ::after.',
    duration: 240, easing: 'out-cubic', trigger: 'hover', kind: 'transition',
    properties: ['transform'],
    from: { transform: 'scaleX(0)' },
    to: { transform: 'scaleX(1)' },
    pseudo: '::after',
    extra: {
      content: '""', position: 'absolute', left: '0', bottom: '-2px',
      width: '100%', height: '2px', 'background-color': 'currentColor',
      'transform-origin': 'left center',
    },
    hostExtra: { position: 'relative' },
    reduced: { strategy: 'instant' },
  },
  {
    id: 'card-lift', name: 'Card Lift', category: 'feedback',
    description: 'Card rises 4px and deepens its shadow on hover/focus.',
    duration: 200, easing: 'ease-out', trigger: 'hover', kind: 'transition',
    properties: ['transform', 'box-shadow'],
    from: { transform: 'translateY(0)', 'box-shadow': '0 1px 2px rgb(0 0 0 / 0.08)' },
    to: { transform: 'translateY(-4px)', 'box-shadow': '0 12px 24px rgb(0 0 0 / 0.14)' },
    reduced: { strategy: 'instant' },
  },
  {
    id: 'button-press', name: 'Button Press', category: 'feedback',
    description: 'Button compresses slightly while pressed.',
    duration: 100, easing: 'ease-out', trigger: 'active', kind: 'transition',
    properties: ['transform'],
    from: { transform: 'scale(1)' },
    to: { transform: 'scale(0.97)' },
    reduced: { strategy: 'instant' },
  },
  {
    id: 'image-zoom', name: 'Image Zoom', category: 'feedback',
    description: 'Image scales inside an overflow-hidden frame on hover/focus.',
    duration: 450, easing: 'out-quart', trigger: 'hover', kind: 'transition',
    properties: ['transform'],
    from: { transform: 'scale(1)' },
    to: { transform: 'scale(1.06)' },
    reduced: { strategy: 'instant' },
  },
  {
    id: 'rotate-icon', name: 'Rotate Icon', category: 'feedback',
    description: 'Chevron or plus icon rotates when its section opens.',
    duration: 240, easing: 'gentle', trigger: 'class', kind: 'transition',
    properties: ['transform'],
    from: { transform: 'rotate(0deg)' },
    to: { transform: 'rotate(180deg)' },
    extra: { display: 'inline-block' },
    reduced: { strategy: 'instant' },
  },
  {
    id: 'shake-error', name: 'Shake Error', category: 'feedback',
    description: 'Short horizontal shake for a rejected field or form.',
    duration: 400, easing: 'ease-in-out', trigger: 'auto', kind: 'keyframes',
    properties: ['transform'],
    stops: [
      { offset: '0%', props: { transform: 'translateX(0)' } },
      { offset: '20%', props: { transform: 'translateX(-6px)' } },
      { offset: '40%', props: { transform: 'translateX(6px)' } },
      { offset: '60%', props: { transform: 'translateX(-4px)' } },
      { offset: '80%', props: { transform: 'translateX(4px)' } },
      { offset: '100%', props: { transform: 'translateX(0)' } },
    ],
    iteration: '1',
    reduced: { strategy: 'static' },
  },
];

const byId = new Map(RECIPES.map((r) => [r.id, r]));

function listRecipes(category) {
  if (!category) return RECIPES.slice();
  return RECIPES.filter((r) => r.category === category);
}

function getRecipe(id) {
  const recipe = byId.get(id);
  if (!recipe) {
    throw new Error(`unknown recipe: ${id} (known: ${[...byId.keys()].join(', ')})`);
  }
  return recipe;
}

module.exports = { CATEGORIES, RECIPES, listRecipes, getRecipe };

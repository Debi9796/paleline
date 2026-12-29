// One door to every material. The parts: core.js (factory and shared uniforms), glsl.js (lighting), things.js, ground.js, walls.js, water.js, skin.js, air.js
export * from './core.js';
export { PAT, world, worldI } from './things.js';
export { facade, facadeOpen, glass } from './walls.js';
export * from './skin.js';
export * from './air.js';

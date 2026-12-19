// Point d'entrée commun de l'interface : Preact + htm (embarqués, aucun CDN).
import { h, render, Fragment } from '../vendor/preact.js';
import { useState, useEffect, useMemo, useRef, useCallback } from '../vendor/hooks.js';
import htm from '../vendor/htm.js';
export const html = htm.bind(h);
export { h, render, Fragment, useState, useEffect, useMemo, useRef, useCallback };

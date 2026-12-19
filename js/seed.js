// Recettes de départ : valeurs génériques, à remplacer par celles de la méthode de
// l'École internationale de boulangerie (toutes modifiables dans la web app).
import { uid } from './engine.js';

const ing = (name, percent, role) => ({ id: uid('ing'), name, percent, role });
const step = (title, detail, role, minutes, o = {}) => ({ id: uid('tpl'), title, detail, role, minutes, isActive: true, notify: true, ...o });

const levainSteps = (ratio) => [
  step('Sortir le levain du frigo', 'Le laisser revenir à température', 'takeOut', 60),
  step('Rafraîchir le levain', `Ratio ${ratio} · jusqu'au pic`, 'feed', 360, { temperatureSensitive: true, measurePH: true }),
];

const recipe = (name, category, difficulty, pieces, pieceWeight, ingredients, steps) => ({
  id: uid('rec'), name, category, difficulty, pieces, pieceWeight, levainHydration: 1,
  ingredients, steps, notes: '', builtIn: true, createdAt: Date.now(),
});

export function seedRecipes() {
  return [
    recipe('Pain de campagne', 'Campagne', 'Facile', 1, 900,
      [ing('Farine T65', 90, 'flour'), ing('Farine T80', 10, 'flour'), ing('Eau', 75, 'water'), ing('Levain liquide', 20, 'levain'), ing('Sel', 2, 'salt')],
      [...levainSteps('1:2:2'),
        step('Autolyse', 'Farine + eau, sans levain ni sel', 'autolyse', 60),
        step('Incorporer levain et sel', 'Pétrissage doux · pH du levain', 'mix', 30, { measurePH: true }),
        step('Pointage', '4 rabats · pH en fin de pointage', 'bulk', 240, { temperatureSensitive: true, measurePH: true, folds: 4, foldInterval: 30 }),
        step('Façonnage', 'Boule serrée, banneton fariné', 'shape', 30),
        step('Apprêt au frigo · 5 °C', 'Sous un torchon', 'proof', 780, { minMinutes: 600, maxMinutes: 960, isActive: false, notify: false, cold: true }),
        step('Préchauffer four + cocotte', '250 °C', 'preheat', 60),
        step('Grigner et enfourner', '20 min couvert + 25 min à 230 °C', 'bake', 45)]),
    recipe('Tourte de seigle', 'Seigle', 'Intermédiaire', 1, 1000,
      [ing('Farine de seigle T130', 100, 'flour'), ing('Eau', 85, 'water'), ing('Levain de seigle', 30, 'levain'), ing('Sel', 2, 'salt')],
      [...levainSteps('1:2:2'),
        step('Mélanger', 'Pâte collante, ne pas pétrir · pH du levain', 'mix', 20, { measurePH: true }),
        step('Pointage', 'Pâte couverte · pH en fin', 'bulk', 120, { temperatureSensitive: true, measurePH: true }),
        step('Façonnage', 'Mains mouillées, moule ou banneton', 'shape', 15),
        step('Apprêt', "Jusqu'aux craquelures", 'proof', 90, { minMinutes: 60, maxMinutes: 150, isActive: false, temperatureSensitive: true, notify: false }),
        step('Préchauffer le four', '250 °C', 'preheat', 45),
        step('Enfourner', '10 min à 250 °C puis 50 min à 210 °C', 'bake', 60)]),
    recipe('Complet aux graines', 'Complet', 'Intermédiaire', 1, 950,
      [ing('Farine T150', 100, 'flour'), ing('Eau', 78, 'water'), ing('Levain liquide', 20, 'levain'), ing('Graines trempées', 15, 'other'), ing('Sel', 2, 'salt')],
      [...levainSteps('1:2:2'),
        step('Tremper les graines', 'Lin, tournesol, courge', 'other', 30),
        step('Pétrir', 'Levain, sel, graines · pH du levain', 'mix', 30, { measurePH: true }),
        step('Pointage', '3 rabats · pH en fin', 'bulk', 210, { temperatureSensitive: true, measurePH: true, folds: 3, foldInterval: 40 }),
        step('Mise en moule', 'Moule beurré', 'shape', 20),
        step('Apprêt au frigo · 5 °C', 'Filmé', 'proof', 720, { minMinutes: 540, maxMinutes: 900, isActive: false, notify: false, cold: true }),
        step('Préchauffer le four', '240 °C', 'preheat', 45),
        step('Cuisson', '50 min, démouler 5 min avant la fin', 'bake', 50)]),
    recipe('Baguettes au levain', 'Viennois', 'Avancé', 3, 300,
      [ing('Farine T65', 100, 'flour'), ing('Eau', 70, 'water'), ing('Levain liquide', 20, 'levain'), ing('Sel', 2, 'salt')],
      [...levainSteps('1:2:2'),
        step('Autolyse', 'Farine + eau', 'autolyse', 45),
        step('Incorporer levain et sel', 'pH du levain', 'mix', 20, { measurePH: true }),
        step('Pointage', '3 rabats · pH en fin', 'bulk', 180, { temperatureSensitive: true, measurePH: true, folds: 3, foldInterval: 45 }),
        step('Diviser et pré-façonner', '3 pâtons de 300 g', 'shape', 30),
        step('Façonner les baguettes', 'Couche farinée', 'shape', 20),
        step('Apprêt au frigo · 5 °C', 'Couverts', 'proof', 720, { minMinutes: 480, maxMinutes: 900, isActive: false, notify: false, cold: true }),
        step('Préchauffer four + plaque', '260 °C, lèchefrite pour la buée', 'preheat', 60),
        step('Grigner et enfourner', '22 min avec buée', 'bake', 25)]),
    recipe('Fougasse aux olives', 'Campagne', 'Facile', 2, 400,
      [ing('Farine T65', 100, 'flour'), ing('Eau', 72, 'water'), ing('Levain liquide', 25, 'levain'), ing("Huile d'olive", 5, 'other'), ing('Olives', 20, 'other'), ing('Sel', 2, 'salt')],
      [...levainSteps('1:2:2'),
        step('Pétrir', 'Huile en fin de pétrissage · pH du levain', 'mix', 25, { measurePH: true }),
        step('Pointage', '2 rabats, olives au 1er', 'bulk', 180, { temperatureSensitive: true, folds: 2, foldInterval: 45 }),
        step('Façonnage', 'Étaler, inciser les feuilles', 'shape', 20),
        step('Apprêt', 'À couvert', 'proof', 60, { minMinutes: 45, maxMinutes: 120, isActive: false, temperatureSensitive: true, notify: false }),
        step('Préchauffer le four', '240 °C', 'preheat', 30),
        step('Cuisson', '20 à 25 min', 'bake', 25)]),
  ];
}

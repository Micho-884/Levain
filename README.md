# Levain : web app de pain au levain

L'app s'utilise sur iPhone et iPad depuis l'écran d'accueil, comme une app classique. Il suffit d'un compte GitHub gratuit : **aucun compte Apple Developer**, aucun serveur, aucun abonnement.
Tout fonctionne **hors ligne** : levains, recettes, plannings et photos restent sur l'appareil.

## Installation (une seule fois, environ 10 minutes)

### 1. Mettre l'app sur GitHub Pages

1. Connectez-vous sur [github.com](https://github.com), ou créez un compte gratuit.
2. En haut à droite, choisissez **+ › New repository**.
   - Nom : `levain` (ou un autre).
   - Visibilité : **Public**. GitHub Pages n'est gratuit que pour un dépôt public. Vos données, elles, ne quittent jamais votre iPhone : seul le code de l'app est public.
   - Cliquez sur **Create repository**.
3. Sur la page du dépôt, cliquez sur **uploading an existing file**. Glissez-y **tout le contenu** du dossier `levain-web` : `index.html`, `sw.js`, `manifest.webmanifest`, `.nojekyll` et les dossiers `css`, `js`, `vendor`, `fonts`, `icons`.
   - Glissez le **contenu** du dossier, pas le dossier lui-même : `index.html` doit être à la racine du dépôt.
   - Le fichier `.nojekyll` est caché sur Mac et Windows : affichez les fichiers cachés pour le voir (⌘ ⇧ . sur Mac). S'il manque, l'app fonctionne quand même.
4. Cliquez sur **Commit changes**.
5. Allez dans **Settings › Pages**. Sous *Build and deployment*, réglez *Source* sur **Deploy from a branch**, *Branch* sur **main** et le dossier sur **/ (root)**, puis **Save**.
6. Attendez une à deux minutes et rechargez la page. L'adresse de votre app s'affiche, du type `https://votre-nom.github.io/levain/`.

### 2. Installer sur l'iPhone et l'iPad

1. Ouvrez l'adresse dans **Safari**.
2. Touchez **Partager** (le carré avec une flèche), puis **Sur l'écran d'accueil**. Laissez « Ouvrir en tant qu'app web » activé, puis touchez **Ajouter**.
3. Ouvrez **Levain** depuis son icône (la mie alvéolée), et non depuis Safari : c'est l'app installée qui garde vos données durablement.
4. Ouvrez-la une première fois avec du réseau. Ensuite, elle fonctionne même en mode avion.

Faites la même chose sur l'iPad.

## Bon à savoir

- **Les rappels sonnent quand l'app est ouverte.** Pendant une fournée, laissez Levain ouverte avec **Écran allumé**, dans l'onglet Production : l'écran ne se met pas en veille et chaque rabat ou étape sonne et s'affiche dans « À faire maintenant ». Si vous rouvrez l'app plus tard, le bandeau montre ce qui est en retard. Touchez l'écran une fois après l'ouverture : iOS n'autorise le son qu'après un premier geste.
- **Reporter une tâche :** 5 min à 1 h. Par défaut, la suite est décalée et l'apprêt compense pour garder l'heure du pain.
- **Modifier la durée** de l'étape en cours : en fin de fournée, l'app propose d'enregistrer les changements comme **nouvelle recette**, en choisissant les étapes à conserver.
- **Photos :** elles sont réduites automatiquement à 1 600 px au plus et compressées (≈ 200 à 400 Ko au lieu de 3 à 5 Mo), avec une vignette de 400 px pour la galerie.
- **iPhone et iPad ne se synchronisent pas** : il n'y a ni compte ni serveur. Pour passer vos données de l'un à l'autre, ou pour les sauvegarder, utilisez **Réglages › Exporter mes données**, rangez le fichier dans Fichiers, puis **Importer** sur l'autre appareil.
- **Sauvegardez de temps en temps.** Si vous supprimez l'icône Levain de l'écran d'accueil, iOS efface aussi ses données.

## Mettre à jour l'app

1. Remplacez les fichiers modifiés dans le dépôt GitHub (**Add file › Upload files**).
2. Dans `sw.js`, changez la ligne `const VERSION = 'levain-v1.0.0';`, par exemple en `v1.0.1`. Sans ce changement, les iPhone gardent l'ancienne version en cache.
3. Ouvrez l'app deux fois : la nouvelle version s'installe à la première ouverture et s'affiche à la suivante. Vos données sont conservées.

## Adapter la méthode (École internationale de boulangerie)

Les durées et coefficients de fermentation sont des valeurs génériques, regroupées en deux endroits :

- `js/engine.js` : objets `FERMENT` (pousse du levain, effet de la température, consistance) et `FLOURS` (vitesse de chaque farine) ;
- `js/seed.js` : recettes de départ.

Toutes les recettes restent modifiables directement dans l'app, et la courbe du levain s'ajuste à vos mesures.

## Pour les curieux

- Ni compilation ni dépendance en ligne. L'interface utilise [Preact](https://preactjs.com) et [htm](https://github.com/developit/htm), embarqués dans `vendor/` (licence MIT), avec les polices Fraunces et Inter (licence OFL) dans `fonts/`.
- Les données sont stockées dans IndexedDB, et le service worker (`sw.js`) met toute l'app en cache pour le mode hors ligne.
- Tests du moteur de calcul : `npm test` (Node 20 ou plus).

## Rappels dans le Calendrier (v1.1)

Les rappels de la web app ne sonnent que si elle est ouverte. Pour être prévenu **écran verrouillé**, ajoutez les rappels de la fournée à l'app Calendrier :

- Au démarrage ou à la programmation d'une fournée, Levain propose « Ajouter au Calendrier ». Touchez ensuite **Tout ajouter** dans l'écran qui s'ouvre.
- Le bouton est aussi sur la carte de la fournée (Production) et sur la page de la fournée.
- Après un **Reporter** ou un **Modifier la durée**, Levain liste les anciens rappels à supprimer et propose d'ajouter les nouveaux. L'app Calendrier d'iOS ne sait pas modifier un événement déjà importé.
- Conseil : créez une fois un calendrier « Levain » dans l'app Calendrier et rangez-y ces rappels.
- La proposition automatique peut être désactivée dans Réglages.

Mise à jour depuis la v1.0 : remplacez tout le contenu du dépôt par celui du zip (la version du cache est déjà passée à `levain-v1.1.0` dans `sw.js`).

## Nouveautés v1.2

- Les onglets Planning et Production sont fusionnés : tout se passe dans **Production**.
- Le bouton **Nouvelle production** permet de choisir la recette dans un menu déroulant, puis l'heure de départ : maintenant, ou pain prêt à une heure donnée. Le planning des étapes s'affiche ensuite.
- Sur la fiche d'une recette, **Faire cette recette** ouvre Nouvelle production avec la recette déjà choisie.
- **Annuler la production** demande une confirmation, puis supprime la production entière : étapes, durées modifiées, mesures et photos. Rien n'est enregistré.

## Nouveautés v1.3

- Les Réglages s'ouvrent depuis l'icône en haut de l'onglet Production.
- « Pas la nuit » ajuste vraiment les horaires. L'app peut utiliser le levain un peu avant ou après son pic, ajuster l'apprêt ou décaler le début. Quand l'heure de pain prêt choisie ne permet pas d'éviter la nuit, elle propose l'heure la plus proche qui l'évite. La marge autour du pic se règle dans `FEED_WINDOW`, dans `js/engine.js`.
- Recettes :
  - plus de niveau de difficulté ;
  - ingrédients saisis en grammes ou en % entiers, l'un recalculant l'autre ; les farines restent à 100 % ;
  - bouton « Liste des ingrédients en % » ;
  - « Supprimer cette recette », avec confirmation.
- Levains :
  - « Supprimer » remplace « Archiver » ; les anciens levains archivés apparaissent dans Mes levains ;
  - seconde farine facultative, sans part à régler ;
  - le planning du rafraîchi se modifie : heure du mélange, durée jusqu'au pic, mise au frigo, prochain rafraîchi.

## Nouveautés v1.4 · Méthode et fermentation

Allez dans Réglages › **Méthode et fermentation**. Chaque valeur de cette page est utilisée par les calculs du planning, pour le pain comme pour le levain :

| Réglage | Effet |
|---|---|
| Température de référence, écart qui double les durées | Durée des étapes « selon la température » (rafraîchi, pointage, apprêt à température ambiante) selon la température de la cuisine |
| Température du frigo | Durée des étapes « au frigo » (écrites pour 5 °C) et heures affichées |
| Temps jusqu'au pic par ratio, levain dur | Pic du levain : courbe, rappels, durée du rafraîchi dans les recettes |
| Marge avant/après le pic | Ce que « Pas la nuit » peut décaler |
| Facteur de durée des farines | Vitesse du levain selon sa farine |
| Pâte visée, échauffement, levain compté | Température de l'eau, affichée à l'étape où l'on verse l'eau |
| Repères de pH | Conseils en orange quand une mesure sort de la plage |

Dans l'éditeur de recette, chaque étape peut être marquée « varie avec la température de la cuisine » ou « au frigo ». La méthode se partage ou s'importe sous forme de fichier.

## Nouveautés v1.5

- Recettes :
  - **Cuisson** : paliers de température et de durée. L'étape de cuisson et le préchauffage du planning les reprennent.
  - **Températures** : température de base et température de la pâte propres à la recette ; par défaut, celles de la Méthode.
  - **Planification Direct / J+1** : en Direct, l'apprêt se fait à température ambiante, sans frigo ; en J+1, il se fait au frigo pendant la nuit.
- Enregistrer une recette modifiée propose deux choix : modifier la recette de base, ou en créer une nouvelle.
- Nouvelle production :
  - choix Direct / J+1 pour la production en cours ;
  - bouton « Commencer la production » ;
  - bouton « Modifier la recette ou le planning ».
- Mon fournil : une réalisation d'exemple par recette est ajoutée une seule fois. Elle est marquée « (exemple) » dans ses notes et peut être supprimée.
- Ingrédients : le menu Type est plus grand, et le total en % de la pâte a été retiré.

## Nouveautés v1.6 · Mon fournil

- **Galerie** : la dernière fournée s'affiche en grand, puis une mosaïque de photos. On peut filtrer par recette ou garder seulement les pains « Avec photos ». Chaque pain peut avoir plusieurs photos : on les fait défiler au doigt, et un compteur indique leur nombre. Le bouton appareil photo ajoute des photos à une fournée.
- **Détail d'une réalisation** :
  - les photos défilent (flèches, points, vignettes) ;
  - six chiffres clés : hydratation, levain, cuisson, four, durée totale, apprêt ;
  - mes notes (commentaires) ;
  - le **récit de la fournée** : une ligne par étape, à déplier une à une ou avec « Tout afficher ». Il montre les reports, les durées modifiées, les pH et les photos prises pendant l'étape ;
  - le bouton « Refaire cette recette ».
- **Plus de notes en étoiles.** Les appréciations (Belle grigne…) et les commentaires sont conservés.
- « Mes farines » s'ouvre depuis le bas de la galerie.

## Nouveautés v1.7 · Photos en plein écran

- Le plein écran s'ouvre de trois façons :
  - le bouton ⛶ sur la photo en grand de la galerie ;
  - le bouton ⛶ sur les vignettes qui ont des photos ;
  - dans le détail d'un pain, un toucher sur la photo ou le bouton ⛶.
- Dans le plein écran :
  - fond noir et photo entière ;
  - on glisse au doigt pour changer de photo, on pince ou on touche deux fois pour zoomer ;
  - le bouton ✕ ferme la photo, et le bouton de partage l'envoie.
- La photo s'adapte quand on tourne l'iPhone, et on reste sur la même photo. L'app n'est plus bloquée en portrait (`"orientation": "any"` dans `manifest.webmanifest`). Le verrouillage de la rotation de l'iPhone garde la priorité.
- Correction : les apprêts au frigo restent bien marqués « au frigo » dans le détail d'une réalisation.

## v1.7.1

- Correction : le bouton + de l’onglet Recettes affichait un écran blanc.
- Correction : la fiche d’une recette créée en fin de production pouvait ne pas s’afficher.
- Si un écran rencontre un problème, un message s’affiche au lieu d’un écran blanc, avec un bouton pour revenir.

## v1.8

- Les « rabats » s’appellent désormais **tours**. Leurs heures sont réparties de façon égale pendant l’étape : par exemple, 2 tours sur 1 h 30 tombent toutes les 30 min. Chaque tour s’affiche dans le planning (Début, Tour 1, Tour 2…, Fin).
- Le nombre de tours réglé dans une étape est bien celui qui s’affiche ; il n’est plus écrit en dur dans le texte de l’étape.
- La durée de l’apprêt se règle aussi directement dans l’étape d’apprêt de l’éditeur (mode Direct ou J+1).

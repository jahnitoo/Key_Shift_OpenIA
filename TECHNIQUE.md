# KeyShift v0.1.0 · Conception et validation

## Étude des dépôts

L’inventaire GitHub du compte a donné six dépôts accessibles. La cible `Key_Shift_OpenIA` était vide. Les autres ont été étudiés en lecture seule. La synthèse repose sur leurs sources, README, configurations, historiques et fichiers de consignes disponibles. Le document Claude Docs externe cité par plusieurs projets n’était pas accessible.

| Dépôt et révision consultée | Éléments retenus |
| --- | --- |
| [octavia / Holy Pitch!](https://github.com/jahnitoo/octavia/tree/f0e0f8f) | Thème « plugin studio », correspondance hauteur/MIDI, commandes tactiles et aide micro. L’autocorrélation d’une seule voix ne suffit pas pour plusieurs cordes. |
| [make-it-groove-mf](https://github.com/jahnitoo/make-it-groove-mf/tree/79c04af) | Théorie isolée de React, gestes qui préservent le défilement, stabilité des commandes et essais au navigateur. |
| [Tune-That-Drum-MF](https://github.com/jahnitoo/Tune-That-Drum-MF/tree/8cfbb94) | Entrée micro brute, liaison directe entre worklet et worker, analyse après l’attaque, FFT, interpolation et seuil. |
| [What-The-Freq](https://github.com/jahnitoo/What-The-Freq/tree/c6dba48) | Moyenne circulaire pour l’accordage, affichage du niveau, gestion de l’entrée audio, tests sur des enregistrements de notes. |
| [Key-Shift](https://github.com/jahnitoo/Key-Shift/tree/95fdf52) | Base technique du micro, trames spectrales, détection des attaques, préférences, curseur et notes CC0. Cette version sœur modélisait uniquement majeur/mineur et orientait le curseur dans l’autre sens. |

Le code commun est intégré localement. Aucune application sœur n’est requise à l’exécution. Le dictionnaire d’accords, le classement polyphonique, l’éditeur et la bibliothèque sont adaptés au cahier des charges de KeyShift.

## Architecture

- **React 18 et TypeScript strict** avec Vite 7, Vitest 5 et Playwright. Les versions sont figées dans le manifeste et le verrou npm. Les outils de compilation et de test ont été actualisés après les alertes npm sur la chaîne historique Vite 5/Vitest 2.
- **Interface** en français, au vouvoiement. Fond bleu nuit `#131820`, affichage creusé `#0b0f15`, mesure cyan `#46d2ff`, transposition ambre `#ffb03b`, rayons de 10 px et commandes principales de 44 px au minimum. Space Grotesk et JetBrains Mono sont hébergées avec l’application. Les versions mobiles affichent les informations de build dans Réglages.
- **Interactions** sur un écran principal. Les dialogues suivent le bouton de retour du téléphone. Le curseur demande un mouvement horizontal de la pastille. Les flèches gauche et droite du clavier suivent le sens visuel. Le signe est inversé uniquement pour cette commande, jamais pour le seuil du micro.
- **Données** dans `localStorage`, sous `keyshift-openia.library.v1` et `keyshift-openia.prefs.v1`. Les sites d’un même compte GitHub Pages partagent leur origine. Ce préfixe évite d’écraser la bibliothèque du projet frère. Les accords sont décrits par leur fondamentale, un suffixe et une basse éventuelle. Le brouillon et les versions nommées contiennent leurs propres accords d’origine et un décalage entier. Les notes transposées sont calculées à l’affichage. Les noms utilisent une graphie fixe pour chaque classe de hauteur, sans déduction de tonalité.
- **Livraison** par GitHub Actions et Pages, avec chemins relatifs et fichiers séparés pour les deux fils de traitement audio. La date de compilation est affichée en heure de Paris.

## Du micro à la proposition

1. Le geste de l’utilisateur démarre un AudioContext interactif. Les contraintes demandent de désactiver l’annulation d’écho, la réduction du bruit et le gain automatique, y compris si le périphérique demandé est indisponible. Le navigateur peut les ignorer. Réglages indique les valeurs rapportées par la piste. Le maintien de l’écran est demandé pendant la capture si disponible.
2. Un AudioWorklet transfère des blocs mono de 1 024 échantillons par MessageChannel au Web Worker. La sortie du graphe est muette. Le vumètre est actualisé environ toutes les 50 ms. Les courbes cyan sont une illustration dont l’amplitude réagit au niveau sonore.
3. Le détecteur suit le niveau RMS par blocs de 10 ms. Une attaque doit franchir le seuil réglable (−45 dBFS par défaut) et dépasser de 6 dB le minimum des 60 ms précédentes. Une période réfractaire de 250 ms évite les déclenchements corde par corde. On laisse passer 80 ms de médiator puis on analyse 720 ms de son. Une nouvelle attaque peut écourter la fenêtre si au moins 400 ms sont disponibles. La fenêtre nominale exige donc environ 0,8 s, auxquelles s’ajoutent les délais du matériel et du calcul.
4. Le module pur `src/dsp/` applique une fenêtre de Hann d’environ 170 ms avec 50 % de recouvrement, une FFT complétée par des zéros (×4) et une interpolation parabolique des pics en échelle logarithmique. Les trames à plus de 20 dB sous la plus forte sont écartées. La moyenne circulaire des écarts au tempérament corrige le désaccord global fin.
5. Sur les pics mesurés entre 70 et 2 100 Hz, l’analyse cherche les fondamentales jusqu’à 550 Hz. En remontant le spectre, elle retranche la part que peuvent expliquer les multiples d’une corde plus grave, avec une tolérance de 32 cents. Un troisième partiel renforce une fondamentale faible déjà observée. La réduction à douze classes de hauteur intervient après cette étape.
6. Les classes de hauteur votent sur plusieurs trames. La basse est retenue par majorité stricte. La similarité cosinus des modèles est corrigée selon les notes manquantes et la basse. Certains doigtés de septième et de neuvième admettent l’omission de la quinte. La reconnaissance exige au moins trois trames, un score de 0,84, une présence simultanée des notes du modèle dans au moins 40 % des trames et une contribution moyenne minimale de chaque note.
7. L’indice sur 100 combine l’adéquation au modèle (38 %), la stabilité (27 %) et l’écart entre les deux meilleures lectures (35 %). C’est un indicateur heuristique. Même un indice élevé ne garantit pas la justesse de l’accord. Après reconnaissance, la proposition et ses deux alternatives restent figées jusqu’à intervention. Aucun résultat du worker n’écrit dans la progression.

## Essais reproductibles

| Vérification | Résultat et portée |
| --- | --- |
| Théorie | 28 types × 12 fondamentales × 25 positions, soit 8 400 transpositions avec basse et retour à l’original. Exemple C, Am, F, G à −2 vérifié. |
| Corpus de référence | 24 accords majeurs et mineurs et 24 autres doigtés dont cinq renversements. 384 premières propositions correctes sur 384 essais. Les huit conditions sont le réglage de base, ±30 cents, −1 demi-ton, bruit à −30 dB sous la crête, grattage à 40 ms par corde, 44,1 et 48 kHz. |
| Conditions cumulées | Sur les mêmes 48 doigtés, trois séries font varier niveau des cordes, désaccord et vitesse avec bruit et deux réflexions simulées. 134/144 en première position, 144/144 parmi les trois lectures. |
| Rejets et stabilité | 33 notes isolées, silence, bruit, impulsion courte et quinte seule rejetés. Attaques espacées et rapprochées, jeu sous le seuil et ambiguïté Am7 / C6/A vérifiés. |
| Navigateur | Playwright sur Chromium avec MediaStream simulé, vrai AudioWorklet et vrai worker. Validation manuelle, gel, correction, ordre, suppression, sauvegarde, copie, rechargement, refus du micro et du stockage, curseur tactile et clavier, navigation arrière. |
| Affichage | Contrôles de débordement horizontal et d’alignement à 320 × 568, 360 × 740, 390 × 844, 412 × 780, 780 × 412, 768 × 1 024, 1 280 × 768 et 1 366 × 900. Le défilement vertical reste possible sur petit écran. |

Les sons sont assemblés à partir de notes de guitare Höfner Club de [Karoryfer Samples](https://github.com/sfzinstruments/karoryfer.black-and-green-guitars), collection « twang », licence CC0 1.0. Les WAV de test sont repris de Key-Shift. Le script `scripts/build-fixtures.mjs` documente leur préparation. Le corpus a servi à ajuster le détecteur. Les mesures de ce tableau ne sont pas un taux de réussite sur de nouvelles guitares.

## Prochaine validation sur instrument

1. Sur Chrome Android, puis Safari iOS, autoriser le micro, jouer lentement C, Am, F, G, puis D7, Cmaj7, Dsus4, C/E et D/F#. Vérifier la lisibilité, les permissions et la reprise après un passage en arrière-plan.
2. Refaire trois prises par accord, guitare acoustique puis électrique en son clair, à deux distances et avec un bruit de pièce. Relever le premier choix, les alternatives et les rejets. Vérifier notamment la basse et les cordes étouffées.
3. Vérifier l’absence d’ajout involontaire en laissant résonner les cordes, puis la sauvegarde après fermeture complète du navigateur. Tester le maintien de l’écran et les entrées Bluetooth sur le matériel cible.

Les notes graves filtrées, la distorsion, un jeu très arpégé, un autre instrument ou une extension faible peuvent fausser l’analyse. Les accords qui partagent les mêmes classes de hauteur restent ambigus sans contexte musical. Les priorités d’amélioration sont une évaluation indépendante sur des prises complètes et un meilleur étalonnage de la confiance et du seuil de bruit sur téléphone.

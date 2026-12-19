# KeyShift v0.5.0 · Conception et validation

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
- **Données** dans `localStorage`, sous `keyshift-openia.library.v2` et `keyshift-openia.prefs.v1`. Les sites d’un même compte GitHub Pages partagent leur origine. Ce préfixe évite d’écraser la bibliothèque du projet frère. Les nouveaux accords de guitare utilisent les suffixes vide, `m` et `5`. Les notes de basse portent le type `note`, une classe de hauteur et une octave. Le calcul passe par la hauteur MIDI absolue pour transposer correctement à la frontière entre Si et Do. Le sélecteur agit sur la capture à venir et chaque entrée garde son propre type. Les anciens accords restent lisibles et transposables avec leur suffixe et leur basse. Le brouillon et les versions nommées contiennent leurs propres accords d’origine et un décalage entier. Les notes transposées sont calculées à l’affichage. Les noms utilisent une graphie fixe pour chaque classe de hauteur, indépendamment de la tonalité estimée.
- **Livraison** par GitHub Actions et Pages, avec chemins relatifs et fichiers séparés pour les deux fils de traitement audio. La date de compilation est affichée en heure de Paris.

## Sessions et vue complète

Chaque brouillon et sauvegarde conserve une liste ordonnée de sections nommées, la position de la section active et un décalage commun. Le changement de section restaure la grille correspondante et ne marque pas le contenu comme modifié. En l’absence de données v2, la lecture reprend le brouillon et les anciennes entrées de `keyshift-openia.library.v1` dans des sessions à une section. Cette ancienne clé reste intacte.

La grille replie les paires original et transposition sur plusieurs rangées. La vue complète mesure l’espace disponible après ouverture et rotation. Elle ajuste la police et le nombre de colonnes en privilégiant les groupes de quatre. Plus il y a d’accords, plus la taille du texte diminue. Le mode section seule permet d’agrandir la partie jouée.

La sélection utilise la position des accords dans chaque section pour distinguer les répétitions. La copie de texte suit l’ordre du morceau et la tonalité choisie. En cas de refus du presse-papiers, le texte reste sélectionnable. La duplication interne reprend les accords d’origine pour éviter une double transposition. Le bouton Vider ne cible que la section active et demande confirmation.

Le parcours Playwright vérifie la reprise des données v1, les ajouts, le renommage, la sauvegarde, la suppression d’une section, la confirmation du vidage, la copie via le presse-papiers et le repli manuel. Il contrôle aussi l’affichage simultané de 96 accords dans une section et de 99 accords sur trois sections en portrait et paysage.

## Degrés de la progression

À partir de deux entrées validées, `src/theory/degrees.ts` compare la section d’origine aux douze gammes majeures et aux douze mineures naturelles. Le score tient compte de la fondamentale et de la qualité des accords, de la fréquence de la tonique, de sa présence aux extrémités et des résolutions V–I. Le V majeur en mineur est admis. Le ♭VII en majeur reçoit un crédit partiel. Une suite de quintes ou de notes isolées donne seulement un centre estimé, avec les degrés repérés par rapport à la gamme majeure. Les degrés d’un morceau en mineur sont relatifs à la gamme mineure naturelle.

Deux tonalités relatives peuvent convenir à une même suite. L’estimation ignore la mélodie, le rythme et les modulations internes. Une correction manuelle est conservée dans le champ facultatif `tonality` de la section. Revenir au calcul automatique ou retirer tous ses accords efface cette correction. Les accords enregistrés restent inchangés. La transposition déplace le nom de la tonique avec les accords et conserve les degrés.

Les tests vérifient les lectures majeures, mineures, avec quintes et avec des accords anciens sur les 25 positions du curseur. Le parcours tactile couvre le détail d’une longue progression, la correction, sa persistance et le retour à l’estimation automatique.

## Basse monophonique

Le sélecteur Guitare / Basse change le détecteur dans le worker sans redémarrer le flux. Un numéro de prise permet d’écarter les réponses tardives lors de la validation, de la correction ou du changement d’instrument. Les préférences conservent le dernier instrument et deux accordages indépendants. Une installation existante conserve le réglage de la guitare et démarre la basse en standard.

Dans `src/dsp/bass.ts`, le détecteur regroupe les échantillons pour conserver environ 11 à 12 kHz à partir de 44,1 ou 48 kHz. Toutes les 40 ms, il calcule le niveau, puis analyse les 160 dernières millisecondes au-dessus du seuil. La fonction de différence normalisée de McLeod donne une mesure de périodicité. L’interpolation parabolique affine les maxima. Le premier pic atteignant 98 % du meilleur score est retenu, sous réserve d’une clarté d’au moins 0,78 pour le meilleur pic. Le calcul peut retrouver une fondamentale atténuée si plusieurs harmoniques conservent sa périodicité.

La plage de capture va de A0 à G4, soit environ 27,5 à 392 Hz. Trois estimations successives espacées de 40 ms doivent tenir dans 42 cents. La fenêtre minimale est ainsi de 240 ms, hors délais du navigateur et du matériel. La confiance affichée dérive du score de périodicité le plus faible des trois fenêtres. Une validation ne réarme pas la même note tenue. Un passage sous le seuil, une nouvelle attaque de plus de 8 dB ou un changement de hauteur permettent de poursuivre.

Les notes tenues sont reconnues une à une. Il faut valider avant de jouer la suivante. Un bourdon régulier, plusieurs cordes simultanées ou une prise qui ne conserve que les harmoniques paires peuvent tromper le détecteur, notamment sur l’octave. Une note seule ne fournit aucune tierce pour déterminer la qualité d’un accord.

### Vérification des notes de basse

- Les sept prises de `tests/fixtures/bass/` reprennent les WAV 32 kHz de [What-The-Freq](https://github.com/jahnitoo/What-The-Freq/tree/c6dba48/public/samples), issus de la basse Darkblack de Karoryfer Samples, licence CC0. Les sept premières propositions donnent la hauteur et l’octave attendues, y compris après filtrage des graves.
- La série facultative utilise les prises forte `rr2` des basses [Babyblue et Darkblack](https://github.com/sfzinstruments/karoryfer.black-and-blue-basses/tree/6e7d674cdb41be7a54dbccb15472401ad01099b9) de Karoryfer Samples, licence CC0. Le premier résultat dans la première seconde de chaque WAV 44,1 kHz est comparé à la hauteur attendue, octave comprise. Au seuil de −45 dBFS, les résultats sont de 41/41 sur Babyblue (B0 à Eb4) et de 42/42 sur Darkblack (B0 à E4). Les mêmes prises passent aussi avec deux filtres passe-haut du premier ordre à 180 Hz en série. Ce filtrage teste une perte de graves et ne reproduit pas tout le traitement d’un téléphone.
- Les signaux synthétiques couvrent le manche de A0 à G4 à 44,1 et 48 kHz, les harmoniques dominantes, le bruit, les notes tenues et répétées. Le parcours dans Chromium injecte des prises réelles dans un flux simulé et vérifie le changement d’instrument, la validation indépendante, l’édition, les degrés, la copie et la sauvegarde mixte.

Pour reproduire la série facultative avec Python 3 et curl, depuis la racine du dépôt, exécuter les commandes suivantes.

```sh
python3 scripts/fetch-bass.py
KEYSHIFT_BASS=tests/recordings/bass npm test -- tests/bass.test.ts
```

## Guitare du micro à la proposition

1. Le geste de l’utilisateur démarre un AudioContext interactif. Les contraintes demandent de désactiver l’annulation d’écho, la réduction du bruit et le gain automatique, y compris si le périphérique demandé est indisponible. Le navigateur peut les ignorer. Réglages indique les valeurs rapportées par la piste. Le maintien de l’écran est demandé pendant la capture si disponible.
2. Un AudioWorklet transfère des blocs mono de 1 024 échantillons par MessageChannel au Web Worker. La sortie du graphe est muette. Le vumètre est actualisé environ toutes les 50 ms. La zone centrale affiche une consigne ou la proposition et ses corrections.
3. Le détecteur suit le niveau RMS par blocs de 10 ms. Une attaque doit franchir le seuil réglable (−45 dBFS par défaut) et dépasser de 6 dB le minimum des 60 ms précédentes. Une période réfractaire de 250 ms évite les déclenchements corde par corde. On laisse passer 80 ms de médiator puis on analyse 720 ms de son. Si le son dépasse le maximum initial de plus de 8 dB entre 65 et 480 ms, le détecteur recale le début de la fenêtre. Cela limite les déclenchements sur le bruit de la main. Une nouvelle attaque peut écourter la fenêtre si au moins 400 ms sont disponibles. La fenêtre nominale exige donc environ 0,8 s, auxquelles s’ajoutent les délais du matériel et du calcul.
4. Le module pur `src/dsp/` applique une fenêtre de Hann d’environ 170 ms avec 50 % de recouvrement, une FFT complétée par des zéros (×4) et une interpolation parabolique des pics en échelle logarithmique. Les trames à plus de 20 dB sous la plus forte sont écartées. La moyenne circulaire des écarts au tempérament corrige le désaccord global fin.
5. Une dernière trame couvre la fin du geste. Cela permet d’entendre une corde aiguë jouée tard. Un pic doit dépasser le seuil d’écoute diminué de 4 dB sur au moins deux trames et un tiers des trames disponibles.
6. Entre 70 et 2 100 Hz, l’analyse regroupe les pics par note et par octave, puis atténue les partiels attribuables à une corde plus grave. Elle repère les fréquences produites par la saturation d’une quinte, notamment à 2,5 fois la fondamentale, très près de la tierce majeure. Une seule série harmonique ou un bruit bref ne suffit pas pour valider un accord.
7. Le moteur combine les niveaux des douze classes de hauteur dans le temps. Il classe les fondamentales en privilégiant la quinte et recherche une tierce majeure ou mineure distincte. La tierce doit persister sur un tiers des trames ou ressortir clairement dans les deux dernières avec la fondamentale et la quinte. En son absence, seule une quinte suffisamment nette autorise un power chord. Si la fondamentale et une autre note ne coïncident pas sur au moins 40 % des trames, l’application invite à rejouer.
8. L’indice de confiance combine la part du spectre expliquée, la stabilité et l’écart entre les deux meilleures fondamentales. Il diminue pour une tierce incertaine ou un signal court. Il ne représente pas une probabilité. Les deux autres boutons changent le type sur la même fondamentale. La commande du micro reste distincte de la validation, même après reconnaissance. Arrêter et relancer l’écoute conserve la proposition. Valider ajoute l’accord sans changer l’état du micro.

## Mesure sur accords joués en entier

Les prises proviennent du jeu [Isolated Guitar Chords de severyn-k](https://huggingface.co/datasets/severyn-k/isolated-guitar-chords/tree/873968c2499d528e57e9909001d4329917f3d677), sous [licence CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Le musicien joue sur une Fender FA-15 3/4 acoustique. Chaque série couvre les douze fondamentales en majeur et en mineur.

On fournit chaque WAV depuis le début à un détecteur neuf, au seuil par défaut de −45 dBFS, avec conversion des pistes stéréo en mono. On compte uniquement **la première proposition affichable** par fichier. Les rejets intermédiaires ne verrouillent pas le micro. Une absence de proposition à la fin du fichier compte comme un échec. Les noms enharmoniques sont normalisés. Le résultat exact exige la bonne fondamentale et le bon type, sans basse ajoutée. La colonne supplémentaire de la v0.1.0 permet de mesurer le gain même en acceptant ces basses.

| Série | Prises | v0.1.0 exacte | v0.1.0 en ignorant la basse | v0.2.0 exacte | Erreurs v0.2.0 | Sans proposition v0.2.0 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `Test` complet | 144 | 59 | 108 | 133 | 9 | 2 |
| `Train` nᵒˢ 3, 5, 9, 15, 17, 22 | 144 | 60 | 106 | 129 | 13 | 2 |
| `Train` nᵒˢ 4, 6, 8, 12, 13, 14, 18, 21, 23, 24 | 240 | 80 | 161 | 210 | 28 | 2 |
| **Total** | **528** | **199** | **375** | **472** | **50** | **6** |

Sur les 22 Ré majeurs, 19 sont lus D et 3 sont lus D5. Les 22 Ré mineurs donnent Dm. La v0.1.0 donnait respectivement 6 et 10 noms exacts. Sur toutes les tonalités, 36 des 50 erreurs de la v0.2.0 sont des propositions de power chords. Si la tierce manque dans la fenêtre analysée, une triade devient difficile à distinguer d’une quinte.

La mise au point a commencé sur 216 autres prises du dossier `Train`. Avant examen de chaque série, les versions intermédiaires obtenaient respectivement 129/144, 128/144 et 207/240. Les essais ont conduit à mieux traiter les cordes tardives, les graves filtrés et les attaques bruyantes. Le tableau indique les résultats après ces corrections, sur les mêmes fichiers. Ces chiffres servent de références de régression. L’ensemble provient de la même guitare et ne permet pas de prédire le taux de réussite sur un autre instrument ou au micro d’un téléphone.

## Power chords et essais complémentaires

- **Guitare électrique**. Les sons [EGFxSet, collection Guitar Chord Mix de ryangowe](https://huggingface.co/datasets/ryangowe/guitar-chord-mix/tree/4448053ced18e67a9f66bfab47ac2de3cc0b4521) sont également sous licence CC BY 4.0. Les cordes enregistrées séparément sont superposées avec un léger décalage. Les 96 quintes couvrent douze fondamentales, deux ou trois cordes et quatre conditions (clair, RAT, TubeScreamer, saturation du mélange clair). Les 96 ont donné la bonne proposition et les 36 cordes isolées ont été rejetées. Ces extraits ont servi au réglage. Il manque encore une validation de power chords joués en entier devant un téléphone.
- **Régression locale**. Les notes de Höfner Club de [Karoryfer Samples](https://github.com/sfzinstruments/karoryfer.black-and-green-guitars), collection « twang » sous licence CC0, sont reprises de Key-Shift. Le script `scripts/build-fixtures.mjs` décrit leur préparation. Les 60 doigtés assemblés sont tous reconnus en standard, à ±30 cents, un demi-ton plus bas, avec bruit à −30 dB, avec 40 ms entre cordes et à 44,1 et 48 kHz. Les 60 cas de saturation après mélange passent aussi. Sur 180 essais cumulant bruit, réflexions, désaccord et variations de jeu, le moteur trouve 178 noms exacts et demande de rejouer deux fois. Les tests isolent aussi le cas du Ré avec une résonance proche du Si, les attaques lentes, la corde isolée et le seuil du micro.
- **Transposition et bibliothèque**. Vérification des 28 anciens types, y compris les trois actuels, sur douze fondamentales et 25 positions avec basse, retour à l’original, copie, rechargement et compatibilité des sauvegardes.
- **Navigateur**. Chromium et Playwright utilisent le véritable AudioWorklet et le worker avec un flux simulé. Le parcours couvre la capture, la correction rapide, la validation, la transposition, le déplacement, la suppression, la persistance, le refus du micro et le stockage indisponible. Les huit formats contrôlés vont de 320 × 568 à 1 366 × 900.

## Reproduire les mesures

Après `npm ci`, `npm test` exécute les essais locaux sans téléchargement audio. Pour inclure les prises externes, Linux et macOS permettent ces commandes avec Python 3 et Node.js.

```sh
python3 scripts/fetch-evaluation.py
KEYSHIFT_AUDIO=tests/recordings npm test -- --reporter=verbose
```

Le script `fetch-evaluation.py` récupère 636 WAV depuis les deux révisions indiquées, dans `tests/recordings/`. Ces sons sont exclus de Git et de la publication. Le rapport liste les écarts par fichier. La référence v0.1.0 correspond au moteur du commit `8cf86bf`, évalué avec le même protocole.

## Validation sur téléphone

En mode basse, comparer la prise au micro du téléphone, face à l’ampli puis par interface audio. Vérifier les cordes à vide, notamment B0 et E1, la répétition d’une note après étouffement et les changements d’octave. Contrôler aussi les bruits de fond et les harmoniques de la saturation.

Comparer les trois formes de Ré puis des accords ouverts et barrés sur Chrome Android et Safari iOS. Varier la distance au micro et le niveau de saturation. Relever la première proposition et les refus pour chaque prise. Sur une guitare accordée en Eb, vérifier aussi les noms avec la compensation active. Tester la reprise après mise en arrière-plan, les autorisations et le maintien de l’écran sur le matériel cible.

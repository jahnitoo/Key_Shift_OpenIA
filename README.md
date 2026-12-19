# KeyShift

*Same progression. Different key.*

[Ouvrir KeyShift sur GitHub Pages](https://jahnitoo.github.io/Key_Shift_OpenIA/)

Avec **Guitare**, KeyShift reconnaît les accords majeurs (D), mineurs (Dm) et les power chords (D5). Avec **Basse**, il identifie une note à la fois, octave comprise. Vous validez chaque proposition avant de transposer la progression. Le traitement du son et les sauvegardes restent dans votre navigateur.

## Jouer une ligne de basse

1. Choisissez **Basse** à côté du micro. Le dernier instrument utilisé reste sélectionné au prochain lancement.
2. Appuyez sur **Activer le micro**. Jouez une seule note, étouffez les autres cordes et laissez sonner environ une demi-seconde.
3. Vérifiez le nom et l’octave. Les cordes à vide en standard donnent **E1, A1, D2 et G2**, avec **B0** pour le Si grave d’une cinq-cordes. **Corriger** permet de choisir la note et l’octave. **Saisie manuelle** fonctionne sans micro.
4. Appuyez sur **Valider**, puis jouez la suivante. Pour répéter une note, étouffez-la brièvement avant de la rejouer. Tant que la proposition est affichée, les notes suivantes sont ignorées.

Vous pouvez changer d’instrument pendant l’écoute. Cela écarte la proposition en attente et conserve les entrées validées. Une même section peut réunir notes et accords. Les degrés d’une ligne de basse indiquent la position des notes dans la gamme. Touchez cette ligne pour choisir la tonalité.

La transposition respecte les octaves. Avec +1 demi-ton, **E1 A1 B0** devient **F1 Bb1 C1**. Le chiffre de B0 indique l’octave. Le 5 de D5 en mode guitare indique un power chord.

Si les graves passent mal, essayez de rapprocher le téléphone du haut-parleur de l’ampli à volume modéré ou choisissez une interface audio dans **Réglages**.

## Capturer et corriger un accord de guitare

1. Appuyez sur **Activer le micro**, autorisez-le, puis grattez un accord. Laissez-le sonner une seconde.
2. Vérifiez la proposition en cyan. Si vous obtenez D5 à la place de D, touchez **D**. Pour changer la fondamentale, touchez **Corriger**. Vous pouvez aussi **Rejouer**.
3. **Valider** ajoute l’accord à la section active. Le bouton du micro reste à sa place. Vous pouvez couper le micro et valider la proposition ensuite. La validation laisse le micro dans l’état choisi. **Saisie manuelle** fonctionne aussi sans micro.
4. Touchez une case pour corriger l’original, changer sa position avec les flèches ou le supprimer. Confirmez avec **Appliquer**.

## Organiser une session

La première section s’appelle **Couplet**. Touchez le crayon de la section active pour la renommer. Avec **+ Section**, ajoutez un refrain, un pont ou toute autre partie du morceau. Vous pouvez commencer à vide ou reprendre les accords d’une section actuelle ou enregistrée. Chaque section possède sa propre progression.

- **Vue complète** adapte la taille des accords à l’écran pour lire la section active ou la session entière. Après transposition, choisissez la version originale ou transposée.
- **Copier** ouvre la sélection. Tous les accords de la section sont présélectionnés. Touchez les accords à inclure ou à exclure, puis **Copier la sélection** pour obtenir du texte. **Session entière** inclut les noms des sections. **Dupliquer** ajoute les accords à la fin de la section choisie.
- **Vider** demande confirmation et retire les accords de la section active. Les autres sections et les sauvegardes restent intactes.
- **Enregistrer** conserve toutes les sections sous un même nom, avec la transposition du morceau. Le dossier **Mes sessions** permet de rouvrir une sauvegarde ou de démarrer une session vide. Les anciennes progressions sont reprises comme sessions à une section.

## Lire les degrés

Dès la deuxième entrée, une ligne sous la grille propose une tonalité et les degrés de la section. Pour **C Am F G C G5**, elle indique **≈ C maj.** et **I – vi – IV – V – I – V⁵**. Le signe ≈ indique une estimation. À −2 demi-tons, la tonalité passe de C à Bb et les degrés restent les mêmes.

Touchez la ligne pour voir chaque accord avec son degré, y compris dans une longue progression. Si vous entendez la suite dans une autre tonalité, choisissez la **Tonalité d’origine** puis **Appliquer**. Le choix reste propre à cette section. Vous pouvez revenir à **Automatique** à tout moment.

Les majuscules désignent les accords majeurs, les minuscules les mineurs et le ⁵ les power chords. Avec uniquement des quintes, KeyShift propose un centre et utilise la gamme majeure comme repère. En mineur, les degrés suivent la gamme mineure naturelle. Par exemple, **Am F C G** donne **i – VI – III – VII** en la mineur.

## Transposer le morceau

Faites glisser la pastille ambre. Chaque cran vers la **gauche monte** d’un demi-ton, chaque cran vers la **droite descend** d’un demi-ton. Les boutons + et − permettent d’avancer d’un cran. La flèche circulaire revient à zéro.

| Ligne | 1 | 2 | 3 | 4 |
| --- | --- | --- | --- | --- |
| Original | C | Am | F | G |
| −2 demi-tons | Bb | Gm | Eb | F |

Chaque case montre l’original en haut et sa transposition en ambre en dessous. Les cases passent à la ligne automatiquement. Le décalage, compris entre −12 et +12, s’applique à toutes les sections depuis leurs accords d’origine. À −2, D, Dm et D5 deviennent C, Cm et C5. Les anciennes progressions conservent leurs extensions et leurs basses.

## Réglages et données

- Utilisez le micro intégré de préférence. Le Bluetooth peut filtrer les graves. Réglez le seuil si l’écoute réagit au bruit de la pièce ou manque des attaques.
- **Un demi-ton plus bas** affiche le nom des positions jouées en Eb. Le réglage s’applique aux nouvelles captures et se mémorise séparément pour la guitare et la basse. Par défaut, le nom correspond au son entendu.
- Le brouillon se restaure après rechargement. Une sauvegarde nommée ne change que si vous la mettez à jour. Effacer les données du site efface aussi les progressions. Il n’y a ni synchronisation ni compte.
- Aucun enregistrement sonore n’est sauvegardé. Les WAV du dépôt ne servent qu’aux tests.

## Lancer et vérifier

Utilisez Node.js 22.12+ sur la branche 22 ou Node.js 24 et npm. L’accès au micro requiert un contexte sécurisé, HTTPS ou localhost, avec AudioWorklet. Le serveur de développement fournit un certificat auto-signé pour les essais sur le réseau local.

```sh
npm ci
npm run dev
```

```sh
npm test
npm run build
npx playwright install chromium
npm run e2e
```

Les tests de navigateur servent `dist/` sur les ports 4173, 4175 et 4177. Vous pouvez définir `CHROMIUM` pour indiquer un exécutable existant. Les captures d’écran sont écrites dans `tests/e2e/out/`. Le workflow GitHub Pages lance l’installation, les tests unitaires et la compilation sur `main`, puis publie uniquement `dist/`.

## Reconnaissance des accords

En mode guitare, le micro et le sélecteur manuel proposent uniquement les trois types ci-dessus. Sur un Ré ouvert, le Fa♯ de la corde aiguë donne D, le Fa donne Dm. Si seules les notes Ré et La ressortent, le moteur propose D5. Une tierce étouffée peut donc changer le résultat. Les boutons à côté de l’accord permettent de changer de type en un geste.

Les [notes techniques et résultats](TECHNIQUE.md) détaillent le protocole, les essais sur accords enregistrés et les limites au micro. Les enregistrements externes sont facultatifs et se téléchargent séparément.

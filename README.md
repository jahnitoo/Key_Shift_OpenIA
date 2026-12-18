# KeyShift

*Same progression. Different key.*

[Ouvrir KeyShift sur GitHub Pages](https://jahnitoo.github.io/Key_Shift_OpenIA/)

KeyShift reconnaît un accord de guitare à la fois, vous laisse le vérifier et transpose votre progression. Le traitement du son et les sauvegardes restent dans votre navigateur.

## Jouer une progression

1. Appuyez sur **Activer le micro** et autorisez son utilisation. Posez le téléphone près de la guitare. Grattez un accord et laissez-le sonner une seconde.
2. Vérifiez le nom en cyan et la basse éventuelle. La proposition reste figée. Choisissez une autre lecture, **Corriger** ou **Rejouer** si besoin. Seul **Valider** ajoute l’accord. **Saisie manuelle** fonctionne aussi sans micro.
3. Touchez une colonne pour corriger l’original, changer sa position avec les flèches ou le supprimer. Confirmez les modifications avec **Appliquer**.
4. Appuyez sur **Enregistrer** et donnez un nom à la progression. Le dossier ouvre vos sauvegardes et permet de repartir sur une progression vide. Vous pouvez mettre à jour un enregistrement ou en faire une copie.
5. Faites glisser la pastille ambre. Chaque cran vers la **gauche monte** d’un demi-ton, chaque cran vers la **droite descend** d’un demi-ton. Les boutons + et − permettent d’avancer d’un cran. La flèche circulaire revient à zéro.

| Ligne | 1 | 2 | 3 | 4 |
| --- | --- | --- | --- | --- |
| Original | C | Am | F | G |
| −2 demi-tons | Bb | Gm | Eb | F |

Les deux lignes défilent ensemble. Le décalage, compris entre −12 et +12, s’applique toujours à l’original. Les suffixes et les basses sont conservés. Par exemple, Dmaj7/F# donne Cmaj7/E à −2.

## Réglages et données

- Utilisez le micro intégré de préférence. Le Bluetooth peut filtrer les graves. Réglez le seuil si l’écoute réagit au bruit de la pièce ou manque des attaques.
- **Un demi-ton plus bas** affiche le nom des positions jouées sur une guitare accordée en Eb. Ce réglage s’applique aux nouvelles captures. Par défaut, le nom correspond au son entendu.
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

Le test de navigateur sert lui-même `dist/` sur le port 4173. Vous pouvez définir `CHROMIUM` pour indiquer un exécutable existant. Les captures d’écran sont écrites dans `tests/e2e/out/`. Le workflow GitHub Pages lance l’installation, les tests unitaires et la compilation sur `main`, puis publie uniquement `dist/`.

## Périmètre de la v0.1.0

Le sélecteur manuel et le curseur prennent en charge **28 types d’accords** et une basse libre. L’analyse au micro compare **22 types** de trois à cinq notes distinctes. Les quintes seules, les onzièmes et les treizièmes se saisissent à la main. La première proposition peut hésiter entre deux noms compatibles avec les mêmes notes, par exemple Am7 et C6/A.

Les [notes techniques et résultats](TECHNIQUE.md) détaillent les choix, les essais de reconnaissance et les vérifications à faire sur instrument.

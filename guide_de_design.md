# Guide de Design : Plateforme d'Événements & Billetterie
**Thème :** *Velours & Vanille (Édition Chaleureuse & Festive)*

---

## 1. Concept & Direction Artistique
Ce thème s'inspire de l'atmosphère feutrée des salles de théâtre et de concert, combinée à la chaleur nostalgique des fêtes de fin d'année. L'alliance des tons crème/vanille, du bordeaux velours, du vert sapin et du brun cacao crée une identité **élégante, accueillante et haut de gamme**.

---

## 2. Palette de Couleurs Finale

| Rôle UI | Nom | Code Hex | Utilisation concrète |
| :--- | :--- | :--- | :--- |
| **Fond principal** | Blanc Crème | `#F7F2EC` | Arrière-plan global de la plateforme (doux et chaleureux). |
| **Surface / Cartes** | Vanille / Marshmallow | `#FFFBE9` | Cartes d'événements, barre de navigation, fond des tickets. |
| **Surface secondaire** | Sugar Cookie (Vanille dorée) | `#FFECC5` | Sections en surbrillance, badges doux, hover de cartes, encadrés VIP. |
| **Couleur primaire** | Bordeaux Profond | `#810B38` | Boutons principaux (« Réserver »), titres majeurs, éléments de marque. |
| **Couleur secondaire** | Carmin Sombre | `#660B05` | Dégradés avec `#810B38`, états *hover* des boutons, bannières *Hero*. |
| **Texte principal** | Hot Cacao | `#562400` | Textes courants, sous-titres et descriptions (plus chaleureux que le noir). |
| **Texte secondaire** | Cacao Doux | `#8A6552` | Dates, lieux, horaires, labels discrets. |
| **Accent / Dispo** | Garland (Vert Sapin) | `#044529` | Statut « Places disponibles », badges de confirmation, icônes de validation. |

### Dégradé de marque
Pour les en-têtes de billets électroniques ou les bannières *Hero* :
```css
background: linear-gradient(135deg, #810B38 0%, #660B05 100%);
```

---

## 3. Règles d'Application UI/UX

### Règle des 60-30-10
* **60 % (Fonds & Surfaces) :** `#F7F2EC`, `#FFFBE9`, `#FFECC5` pour une lecture fluide et chaleureuse.
* **30 % (Identité & Actions) :** `#810B38` et `#660B05` pour les bannières, en-têtes de billets et boutons principaux.
* **10 % (Accents & Structure) :** `#044529` et `#562400` pour les textes, bordures fines et statuts de disponibilité.

### Contrastes des boutons & badges
* **Bouton principal (« Réserver ») :** Fond `#810B38` (ou dégradé vers `#660B05`) + texte `#FFFBE9`.
* **Badge « Places disponibles » :** Fond `#044529` + texte `#FFFBE9`.
* **Badge « VIP / À la une » :** Fond `#FFECC5` + bordure et texte `#562400`.

### Design des Tickets Électroniques
* **Fond :** `#FFFBE9` (Vanille).
* **En-tête :** Dégradé `#810B38` → `#660B05` avec texte `#FFFBE9`.
* **Découpe :** Encoches circulaires sur les côtés + ligne en pointillés `#562400` à `25 %` d'opacité.
* **Texte :** `#562400` (Hot Cacao) pour les informations de l'événement et `#8A6552` pour les métadonnées.

---

## 4. Typographie Recommandée
* **Titres (Événements, Affiches, Hero) :** *Playfair Display* (esprit théâtre, opéra, classique chic).
* **Interface & Corps de texte :** *Plus Jakarta Sans* ou *Inter* (lisibilité parfaite pour les horaires, prix et numéros de sièges).

---

## 5. Doodles de Noël (Illustrations & Décorations)

Pour renforcer le côté chaleureux, artisanal et festif sans surcharger l'interface, intégrer des **doodles minimalistes dessinés à la main** (trait fin `1.5px`, style ligne continue / *line-art*).

### Motifs à inclure
* **Rubans & nœuds** (en écho au velours de Noël).
* **Branches de sapin, houx et baies.**
* **Étoiles scintillantes et flocons de neige simples.**
* **Sucre d'orge, bougies et petits grelots.**
* **Silhouettes festives liées au spectacle** (tickets entourés de houx, petits rideaux de scène noués).

### Couleurs des doodles
* Sur fond clair (`#F7F2EC` / `#FFFBE9`) : traits en **Hot Cacao** (`#562400` à 20–40 % d'opacité), **Garland** (`#044529`) ou **Bordeaux** (`#810B38`).
* Sur fond foncé (`#810B38` / `#660B05`) : traits en **Vanille dorée** (`#FFECC5` à 30–60 % d'opacité) ou **Marshmallow** (`#FFFBE9`).

### Emplacements conseillés
* **Bannière Hero :** Quelques étoiles et branches de sapin en filigrane dans les coins.
* **Cartes d'événements :** Un petit doodle discret (flocon ou nœud) sur le coin supérieur des événements spéciaux / de Noël.
* **Séparateurs de sections :** Une fine ligne agrémentée d'un petit brin de houx ou de trois étoiles centrées.
* **Billets électroniques :** Petits flocons ou nœud en coin du ticket en filigrane très léger (`10–15 %` d'opacité) pour ne pas gêner la lecture du QR code.
* **Pied de page (Footer) :** Une frise discrète de doodles festifs au-dessus du copyright.

## Layout, Alignements, Espacements & Animations (Standard Plateforme Pro)

* **Grille & Largeur globale (Suppression des espaces latéraux excessifs) :** Utilise un conteneur principal fluide centré (`max-width: 1440px` ou `max-w-7xl` / `w-full` pour les bannières *Hero* et le *Header*) avec des marges latérales adaptatives strictes (`padding-inline: clamp(1rem, 4vw, 3rem)` ou `px-4 sm:px-6 lg:px-8`). Supprime tout espace blanc ou marge superflue à gauche et à droite sur les grands écrans afin que le contenu occupe élégamment toute la largeur utile, à la manière des grandes plateformes de billetterie (Ticketmaster, Eventbrite, Shotgun).
* **Alignement & Paddings des cartes (Événements & Billetterie) :** Applique un système de grille CSS rigoureux (`grid-template-columns: repeat(auto-fill, minmax(300px, 1fr))` avec un `gap: 1.5rem` constant). Toutes les cartes d'événements doivent partager la même hauteur (`height: 100%`, `display: flex; flex-direction: column`) avec des paddings internes uniformes (`16px` à `24px`), des images cadrées au même ratio (`aspect-ratio: 16/9` ou `4/3`, `object-fit: cover`) et le bouton d'action « Réserver » ancré proprement en bas (`margin-top: auto`).
* **Typographie, Kerning & Lisibilité :** Maintiens un alignement strict à gauche pour les blocs de texte et une hiérarchie verticale claire (`line-height: 1.2` pour les titres, `1.5` pour le corps de texte). Optimise le *kerning* / *letter-spacing* avec un léger resserrement sur les grands titres serif (`-0.02em`) pour un rendu éditorial haut de gamme, et un léger espacement (`+0.04em` à `+0.08em`) sur les badges, boutons et textes en majuscules.
* **Animations & Micro-interactions fluides :**
  * **Apparition au défilement (*Scroll Reveal*) :** Fais apparaître les sections et grilles d'événements progressivement avec un léger glissement vers le haut et un fondu (`opacity: 0 → 1`, `translateY(16px) → 0`, courbe `cubic-bezier(0.22, 1, 0.36, 1)`).
  * **Survol des cartes & boutons (*Hover*) :** Au survol d'une carte d'événement, applique une élévation subtile (`translateY(-4px)`), une ombre douce teintée Cacao (`0 12px 24px rgba(86, 36, 0, 0.08)`) et un léger zoom sur l'affiche (`scale(1.03)`). Les boutons bordeaux (`#810B38` → `#660B05`) doivent avoir une transition fluide (`200ms ease`) et un léger retour tactile au clic (`active:scale(0.97)`).
  * **Interaction sur les tickets :** Ajoute un léger effet de brillance (*shimmer*) ou de bascule au survol des billets électroniques pour renforcer l'aspect VIP.
  * **Doodles de Noël animés :** Anime très discrètement les doodles (flocons, petites étoiles) avec un flottement lent en CSS (`@keyframes float`) ou un léger scintillement d'opacité (`opacity: 0.4 ↔ 0.8`), tout en respectant la préférence système `prefers-reduced-motion` pour l'accessibilité.
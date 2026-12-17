# ESTLC · Cycle 2 · Projet 2 — Vérifier les droits côté client

**Politique publiée, décision locale et contrôle des événements**

- **Établissement :** École Supérieure de Transport, de Logistique et de Commerce (ESTLC — Université d'Ébolowa, Ambam)
- **Filière :** Génie Informatique des Systèmes Logistiques Intelligents
- **Auteur :** PETNGA NYA KENN BRAYAN (`23TLC014L`)
- **Supervision :** Pr. David Bromberg

---

## Présentation du projet

Ce projet développe le client et le serveur interactif d'une messagerie TCP en **Node.js** (`>= 22`) utilisant le moteur **Maelys Datalog** (`@maelys-dev/datalog` v0.27.1 en WebAssembly). Le client récupère la politique Datalog publiée par le serveur, en vérifie l'intégrité cryptographique, entretient une copie locale synchronisée des faits publics de chaque groupe et vérifie chaque notification d'événement avant de mettre son état à jour.

---

## Fonctionnalités réalisées (Étapes 1 à 5)

1. **Vérification de la politique annoncée (`src/client/verify_policy.js`)**
   - Contrôle de la correspondance `id` et `fingerprint` entre `server-hello` et `policy-ok`.
   - Vérification du condensat SHA-256 UTF-8 du texte source Datalog, chargement via `Policy.load` et comparaison avec l'empreinte calculée par le moteur.

2. **Copie locale des groupes (`src/client/group_store.js`)**
   - Stockage d'un état par groupe (`revision`, `policy`, `synced`, `facts`).
   - Application des instantanés (`facts-ok`), rejet des événements obsolètes/dupliqués, suspension en cas de révision manquante ou d'empreinte divergente, et gestion des 11 transitions (`muted`, `unmuted`, `joined`, `left`, `kicked`, `invited`, `banned`, `unbanned`, `promoted`, `demoted`, `setting`).

3. **Commande locale `why` et motifs de refus (`src/client/reasons.js`, `src/client/client_core.js`)**
   - Évaluation locale `why;action;groupe[;dest]` sans aucun appel réseau.
   - Explication lisible des refus (`muted`, `member`, `can_moderate`, `above`, `banned`) et réponse `Décision indisponible` en cas de donnée privée absente ou de copie non synchronisée.

4. **Contrôle local des événements (`src/client/client_core.js`)**
   - Reconstruction de la requête à partir du type d'événement (`muted -> mute`, `kicked -> kick`, etc.) et évaluation **sur l'état antérieur** à l'événement.
   - Rejet avec signalement d'incohérence lorsque l'auteur n'avait pas le droit d'agir, sans modifier la copie locale ni avancer la révision.

5. **Cadrage NDJSON et dialogue TCP interactif (`src/client/framing.js`, `src/server/server.js`, `src/client/client.js`)**
   - Parseur ligne-par-ligne résistant aux paquets TCP fragmentés ou groupés.
   - Serveur interactif gérant `client-hello`, `policy`, `facts` (`facts-ok` sans fuite des blocages privés / `facts-denied`), `join`, `mute`, `unmute`, `kick`, `gbroadcast`, `can` et diffusion des événements.
   - Client supportant le rejeu de fichier (`--file`), le rejeu TCP (`--replay`) et le dialogue interactif avec resynchronisation automatique.

---

## Arborescence

```text
projet-2/
├── LISEZMOI.md                  # Consignes d'origine du banc de rejeu
├── README.md                    # Présentation du Projet 2
├── package.json                 # Dépendances (@maelys-dev/datalog) et scripts npm
├── package-lock.json
├── scenario.js                  # Générateur et serveur de rejeu du scénario
├── rapport_projet2.pdf          # Rapport technique complet (16 pages)
├── src/
│   ├── client/
│   │   ├── client.js            # CLI (--file, --replay, mode interactif)
│   │   ├── client_core.js       # Cœur client : why, événements, resynchronisation
│   │   ├── framing.js           # Parseur NDJSON fragmenté/collé
│   │   ├── group_store.js       # Copie locale et transitions par révision
│   │   ├── reasons.js           # Traduction filtrée des refus
│   │   └── verify_policy.js     # Vérification SHA-256 et empreinte de politique
│   ├── common/policy/
│   │   ├── chat.dl              # Règles Datalog (incluant facts, unmute, join)
│   │   ├── domain.js            # Déclaration du domaine Datalog
│   │   └── policy.js            # Adaptateur Maelys Datalog WASM
│   └── server/
│       └── server.js            # Serveur TCP interactif (127.0.0.1:7012)
└── test/                        # 6 fichiers de tests node:test (19 tests)
```

---

## Installation, exécution et tests

Prérequis : **Node.js 22** ou plus récent.

```bash
# Installer les dépendances verrouillées
npm ci

# Lancer toutes les suites de tests (19/19 tests)
npm test

# Rejouer le scénario depuis un fichier
npm run --silent scenario > scenario.ndjson
node src/client/client.js --file scenario.ndjson
```

En mode interactif TCP (`127.0.0.1:7012`, configurable via `PORT`) :

```bash
# Terminal 1 : serveur interactif
npm run server

# Terminal 2 : client interactif (ex. bob ou alice)
npm run client -- bob
```

---

## Rapport du projet

- **Version PDF :** [`rapport_projet2.pdf`](./rapport_projet2.pdf)

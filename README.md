# Sayig

Sayig is a privacy-preserving public document signing and verification application for Bhutanese document workflows.

It combines:

- client-side PDF encryption
- Bhutan NDI e-signature proof requests
- browser-side PDF signature stamping
- signed verification envelopes
- Solidity-based hash anchoring

The goal is that Sayig can help route and verify document signing without needing to read the contents of user documents.

## Repository Structure

```txt
client/    React + Vite frontend
server/    TypeScript Express API, Sequelize models, migrations
contract/  Foundry Solidity project for document hash anchoring
docs/      Architecture notes and NDI references
```

Important docs:

- [Encrypted document verification flow](docs/encrypted_document_verification_flow.md)
- [E-signature placement notes](docs/e-signature_placement.md)
- [Bhutan NDI reference PDF](docs/BHUTAN-NDI.pdf)

## How It Works

### Document Creation

1. Creator uploads a PDF in the browser.
2. Browser generates a one-time document secret: `sayig-v1_...`.
3. Browser encrypts the PDF locally using WebCrypto:
   - HKDF-SHA-256 key derivation
   - AES-GCM encryption
4. Only encrypted bytes are sent to Sayig.
5. Creator shares the document secret with the signer through a separate secure channel.

Sayig does not store or receive the document secret.

### Signing

1. Signer opens the signature request.
2. Signer enters the document secret.
3. Browser decrypts the encrypted PDF locally.
4. Sayig starts a Bhutan NDI proof request for:
   - `E-signature`
   - `Full Name`
5. Signer scans the QR/deep link in the Bhutan NDI app.
6. Sayig receives the proof result through NATS.
7. Browser stamps the returned e-signature image into the PDF locally.
8. Browser computes the plaintext signed PDF hash.
9. Browser encrypts the final signed PDF locally and uploads only encrypted bytes plus the plaintext hash.

### Verification

Verification does not require the document secret.

Anyone with the final signed PDF can upload it to Sayig. Sayig computes the uploaded PDF hash and checks:

- whether the hash matches a completed Sayig document
- whether the verification envelope is signed by Sayig
- whether the envelope hash is anchored on-chain
- whether the on-chain document hash matches the uploaded PDF hash

The blockchain anchor stores only hashes, not document contents.

## Prerequisites

- Node.js
- npm
- PostgreSQL
- Foundry (`forge`, `anvil`) for contract development
- Bhutan NDI demo credentials:
  - `NDI_ACCESS_TOKEN`
  - `NDI_NATS_NKEY`

## Setup

Install dependencies:

```bash
cd client
npm install

cd ../server
npm install
```

Create server env:

```bash
cd server
cp .env.example .env.development
```

Update `server/.env.development` with local database, JWT, NDI, and anchor settings.

Example anchor settings for local Anvil:

```env
SAYIG_ANCHOR_RPC_URL=http://localhost:8545
SAYIG_ANCHOR_PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
SAYIG_ANCHOR_CONTRACT_ADDRESS=<deployed-contract-address>
SAYIG_ANCHOR_CHAIN_ID=31337
```

## Database

Start PostgreSQL using the provided compose file if needed:

```bash
cd server
docker compose up -d
```

Run migrations:

```bash
cd server
npm run db:migrate
```

Check migration status:

```bash
npm run db:migrate:status
```

## Smart Contract

The anchor contract is in:

```txt
contract/src/SayigDocumentAnchor.sol
```

Run tests:

```bash
cd contract
forge test
```

Run a local chain:

```bash
make anvil
```

Deploy to the configured RPC:

```bash
make deploy
```

After deployment, copy the contract address into `server/.env.development` as `SAYIG_ANCHOR_CONTRACT_ADDRESS`.

## Development

Server:

```bash
cd server
npm run dev
```

Client:

```bash
cd client
npm run dev
```

Build:

```bash
cd server
npm run build

cd ../client
npm run build

cd ../contract
forge test
```

Client lint:

```bash
cd client
npm run lint
```

## Environment Variables

Server variables are documented in [server/.env.example](server/.env.example).

Key variables:

```env
DB_HOST=
DB_PORT=
DB_USER=
DB_PASSWORD=
DB_NAME=
JWT_SECRET=
CORS_ORIGIN=

NDI_ACCESS_TOKEN=
NDI_API_BASE=https://demo-client.bhutanndi.com
NDI_NATS_NKEY=
NDI_NATS_SERVER=wss://natsdemoclient.bhutanndi.com
NDI_ESIGN_SCHEMA=https://dev-schema.ngotag.com/schemas/4a2554a5-e347-49e9-81b4-932d25c1aca3
NDI_FOUNDATIONAL_ID_SCHEMA=https://dev-schema.ngotag.com/schemas/c7952a0a-e9b5-4a4b-a714-1e5d0a1ae076

SAYIG_ANCHOR_RPC_URL=
SAYIG_ANCHOR_PRIVATE_KEY=
SAYIG_ANCHOR_CONTRACT_ADDRESS=
SAYIG_ANCHOR_CHAIN_ID=
```

## Security Notes

- Do not commit production secrets.
- Do not log document secrets, raw PDFs, encrypted private keys, JWTs, or NDI payloads.
- Sayig cannot recover encrypted documents if the user loses the document secret.
- Verification remains possible without the secret if the verifier already has the final signed PDF.
- The NDI e-signature image is treated as temporary signing-session data and is cleared after completion.

## Current Limitations

- Existing plaintext records created before the encryption flow are not automatically migrated to encrypted storage.
- The signer must receive the document secret through an external secure channel.
- The server lint script exists, but the server package currently does not include ESLint as a dependency.
- The frontend bundle is large because PDF rendering and PDF editing libraries are loaded in the main app bundle.

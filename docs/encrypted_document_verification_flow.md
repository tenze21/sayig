# Encrypted Document Storage and Keyless Verification

Sayig should not be able to read user documents. The application should store only encrypted PDF bytes, while still allowing anyone with the final signed PDF to verify that it is authentic and untampered.

This document defines the intended flow.

## Core Idea

Use two separate hashes:

1. `ciphertextHash`
   - Hash of the encrypted PDF stored by Sayig.
   - Used only for storage integrity.
   - Not useful for public document verification.

2. `plaintextSignedPdfHash`
   - Hash of the final signed PDF before encryption.
   - Used for verification.
   - Stored in the verification envelope.
   - Anchored on-chain through the Sayig document anchor contract.

The public verification flow uses `plaintextSignedPdfHash`, so it does not require the encryption key.

## Trust Model

Sayig should be able to:

- Store encrypted documents.
- Route signature requests.
- Receive NDI proof responses.
- Store and anchor verification envelopes.
- Verify an uploaded final signed PDF by hash.

Sayig should not be able to:

- Read original PDFs.
- Read final signed PDFs stored in its database.
- Recover document contents later if users lose the secret.

Users must understand:

- The document secret is required to decrypt Sayig's stored copy.
- If the document secret is lost, Sayig cannot recover the stored encrypted document.
- Verification still works without the secret if the verifier already has the final signed PDF.

## Document Secret

The document secret should be generated in the browser, not by the server.

Recommended format:

```txt
sayig-v1_<base64url-encoded-32-random-bytes>
```

Generation:

- Use `crypto.getRandomValues` to generate 32 random bytes.
- Show the secret to the creator once.
- The creator shares it with the signer through an external secure channel.
- The secret is never sent to Sayig.
- The secret is never stored by Sayig.

Do not allow weak user-chosen passwords as the default. If passphrases are later supported, use a memory-hard KDF such as Argon2id.

## Key Derivation

Use WebCrypto in the browser.

Recommended:

- `HKDF-SHA-256`
- Input key material: decoded document secret bytes.
- Salt: per-document random 16 or 32 bytes.
- Info: `sayig document encryption v1`
- Output key: 256-bit AES key.

Encryption:

- Algorithm: `AES-GCM`
- IV: 96-bit random IV per encryption.
- Never reuse an IV with the same key.
- Store salt and IV with the encrypted document metadata.

The salt and IV are not secret.

## Creation Flow

1. Creator selects a PDF in the browser.
2. Browser generates a document secret.
3. Browser derives an AES-GCM key from the secret.
4. Browser encrypts the original PDF locally.
5. Browser uploads only encrypted bytes to Sayig.
6. Sayig stores:
   - encrypted PDF bytes
   - encryption algorithm metadata
   - salt
   - IV
   - signature placement metadata
   - signer email
7. Creator saves the secret and shares it with the signer out of band.

At no point does Sayig receive the plaintext PDF or document secret.

## Signing Flow

The final PDF stamping must happen in the signer browser. If the backend stamps the PDF, Sayig would need plaintext access, which breaks the privacy model.

1. Signer opens their signature request.
2. Signer enters the document secret locally.
3. Browser derives the AES-GCM key.
4. Browser downloads encrypted PDF bytes from Sayig.
5. Browser decrypts the PDF locally.
6. Signer starts the NDI e-signature proof request.
7. Sayig creates the NDI proof request and shows the signer the QR/deep link.
8. Signer approves in Bhutan NDI wallet.
9. Sayig receives the NDI proof response through NATS.
10. Sayig exposes the e-signature image to the signer browser only for the active signing session.
11. Browser stamps the e-signature image into the PDF locally using the creator's placement metadata.
12. Browser computes:

```txt
plaintextSignedPdfHash = sha256(final signed PDF bytes)
```

13. Browser encrypts the final signed PDF locally.
14. Browser uploads to Sayig:
   - encrypted final signed PDF bytes
   - encryption metadata for the final encrypted copy
   - `plaintextSignedPdfHash`
   - signature completion metadata

Sayig stores the encrypted final PDF but only sees the plaintext hash.

## Verification Envelope

After signing completes, Sayig creates a canonical verification envelope:

```json
{
  "version": 1,
  "app": "sayig",
  "document": {
    "id": "...",
    "sha256": "<plaintextSignedPdfHash>",
    "title": "...",
    "originalFilename": "...",
    "pageCount": 1,
    "signedAt": "..."
  },
  "signatureRequest": {
    "id": "...",
    "signerEmail": "...",
    "signerHolderDid": "did:key:...",
    "ndiProofThreadId": "...",
    "placement": {
      "pageNumber": 1,
      "x": 100,
      "y": 200,
      "width": 180,
      "height": 64,
      "pageWidth": 595,
      "pageHeight": 842
    }
  }
}
```

The envelope must be canonicalized before hashing. Use stable JSON serialization with sorted keys.

Then:

```txt
envelopeHash = sha256(canonicalEnvelopeJson)
```

Sayig signs `envelopeHash` using its anchor signing key.

## Blockchain Anchor

The smart contract stores:

- `envelopeHash`
- `plaintextSignedPdfHash`
- anchorer address
- anchor timestamp

The contract does not store:

- PDF bytes
- encrypted PDF bytes
- signature image
- signer email
- NDI payload
- document title

The chain anchor proves the envelope existed at or before the anchor transaction and that the final signed PDF hash was bound to it.

## Keyless Verification Flow

Verification must not require the document secret.

1. Verifier uploads the final signed PDF they already possess.
2. Browser or server computes:

```txt
sha256(uploadedPdfBytes)
```

3. Sayig checks for a completed document whose `plaintextSignedPdfHash` matches.
4. Sayig returns:
   - verification envelope
   - Sayig signature over the envelope hash
   - anchor transaction data
   - signer holder DID
   - signing timestamp
5. Verifier checks:
   - uploaded PDF hash equals envelope `document.sha256`
   - Sayig signature over `envelopeHash` is valid
   - `envelopeHash` is anchored on-chain
   - on-chain `documentHash` equals uploaded PDF hash

No decryption secret is needed because verification is about the PDF the verifier already has.

## Lost Secret Behavior

If the document secret is lost:

- Sayig cannot decrypt the stored encrypted PDF.
- The creator and signer cannot recover Sayig's stored copy through Sayig.
- Anyone who still has the final signed PDF can verify it normally.

This is acceptable and intentional for a privacy-first system.

## Implementation Implications

Backend changes needed:

- Store encrypted PDF bytes instead of plaintext `pdfData`.
- Store encryption metadata: algorithm, salt, IV, ciphertext hash.
- Store plaintext final signed PDF hash after signer-side completion.
- Stop backend PDF stamping.
- Keep NDI proof response handling, but provide the e-signature image to the signer browser for local stamping.
- Generate and anchor verification envelopes using the plaintext signed PDF hash supplied by the signer browser.

Frontend changes needed:

- Generate document secret on creation.
- Encrypt original PDFs before upload.
- Decrypt PDFs locally for signer preview.
- Stamp e-signature locally.
- Hash final signed PDF before encryption.
- Encrypt final signed PDF before upload.
- Upload plaintext hash plus encrypted final PDF.

Security considerations:

- Never log document secrets.
- Never send document secrets to the backend.
- Never log raw PDF bytes or signature images.
- Clear decrypted PDF bytes and signature image data from browser state after signing.
- Use fresh IVs for every encryption.
- Treat NDI e-signature image as sensitive temporary data.


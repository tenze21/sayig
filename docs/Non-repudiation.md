# Non-repudiation in Sayig
In Sayig, a signer cannot easily deny signing because the completed document is tied to:

  - the signer’s Bhutan NDI identity proof
  - the signer’s NDI-provided e-signature
  - the signed document’s cryptographic hash
  - a signed verification envelope containing signer metadata and timestamp
  - an optional blockchain anchor for the envelope hash

  So the argument is:

> This exact document was signed by a holder of this NDI identity at this time, and the document has not changed since.
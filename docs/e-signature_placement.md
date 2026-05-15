# E-Signature Placement in PDF Documents

## Overview

The goal is to build a two-phase e-signature workflow:

1. **Creator phase** — the document creator selects specific positions on a PDF where signatures should go.
2. **Signer phase** — when the signer opens the document, the application knows exactly where to place the signature image.

---

## How PDF Coordinates Work

PDFs use a fixed coordinate system rooted at the **bottom-left corner** of each page, measured in **points** (1 point = 1/72 inch). A position is described as `(x, y, width, height)` on a specific page number.

This coordinate system is resolution-independent — it refers to the same physical spot regardless of screen size or zoom level.

**Important:** Screens count from the top-left, PDFs count from the bottom-left — so a Y-axis inversion is required when converting between screen and PDF coordinates.

---

## Step 1: Creator Places a Signature Field

When the creator drags a signature box onto the PDF:

1. The app renders the PDF page as an image at a known scale/DPI.
2. The user drags a rectangle — the app captures screen-pixel coordinates `(screenX, screenY, screenW, screenH)`.
3. These are converted to PDF coordinates:

```
pdfX = screenX / scale
pdfY = (pageHeightInPoints) - (screenY / scale) - (screenH / scale)
pdfW = screenW / scale
pdfH = screenH / scale
```

4. The position is stored — either as a **native PDF AcroForm field** or in an **external database**.

---

## Step 2: Storing the Position — Two Approaches

### Approach 1: Native PDF AcroForm Fields (recommended)

The PDF spec (ISO 32000) has a built-in interactive form system called **AcroForm**. A signature field is embedded directly into the PDF's object tree:

```
<< /Type /Annot
   /Subtype /Widget
   /FT /Sig               ← Field Type = Signature
   /Rect [100 400 300 450] ← x1 y1 x2 y2 in PDF points
   /P 3 0 R               ← Reference to page object (page 3)
   /T (SignatureField1)   ← Field name
   /V null                ← Empty until signed
>>
```

The PDF becomes self-contained — any PDF reader can detect unsigned fields. This approach also supports cryptographic signing (PKI certificates). Used by DocuSign, Adobe Sign, etc.

### Approach 2: External Metadata (simpler apps)

The PDF is stored as-is, and field positions are kept in a separate database or JSON structure:

```json
{
  "docId": "abc123",
  "signers": [
    {
      "email": "signer@example.com",
      "page": 2,
      "x": 100,
      "y": 400,
      "width": 200,
      "height": 50
    }
  ]
}
```

The signing app looks up this metadata when the signer opens the link. Simpler to implement, but the PDF itself has no knowledge of the signature fields.

---

## Step 3: Signer Opens the Document

1. The app parses the PDF and finds all signature fields (AcroForm `/FT /Sig` entries, or fetches external metadata).
2. It reads the `/Rect` (or stored coordinates) to know where to render the signature box on screen.
3. The signer draws or uploads their signature image.
4. The app stamps the signature image onto the PDF at exactly those coordinates.
5. The AcroForm `/V` field is filled with cryptographic signature data and the PDF is saved.

---

## Full Flow

```
CREATOR SIDE                          SIGNER SIDE
─────────────────                     ─────────────────
1. Upload PDF                         5. Receive signing link
2. PDF rendered on canvas             6. App fetches PDF + field positions
3. Drag signature box on screen       7. PDF rendered, field highlighted
4. Screen coords → PDF coords         8. Signer draws signature
   stored as AcroForm /Sig field  →   9. Signature image stamped at
   (or in external DB)                   stored (x, y, w, h) on that page
                                     10. Field value filled + PDF saved
```

---

## Relevant Libraries

| Library | Language | Notes |
|---|---|---|
| pdf-lib | JavaScript | Create/modify PDFs, embed AcroForm fields |
| PyMuPDF | Python | Read/write PDFs, extract field positions |
| iTextSharp | .NET | Full AcroForm and digital signature support |
| PDFBox | Java | Apache library with full AcroForm support |

---

## Further Reading

- **PDF 32000-1:2008 spec** — Section 12.7 (Interactive Forms) and Section 12.8 (Digital Signatures)
- Available free from Adobe's website
export type User = {
  email: string
  role?: string
  signingAuthority?: string
  publicAddress?: string
  hasSignatureImage?: boolean
}

export type AuthFormValues = {
  email: string
  password: string
  signatureImage?: FileList
}

export type SignaturePlacement = {
  pageNumber: number
  x: number
  y: number
  width: number
  height: number
}

export type SignatureRequest = {
  id: string
  documentId: string
  signerEmail?: string
  signerFullName?: string
  signerHolderDid?: string
  status: string
  createdAt?: string
  updatedAt?: string
  requestedAt?: string
  signedAt?: string
  placement: SignaturePlacement
  document?: {
    title?: string
    originalFilename?: string
    encryptionSalt?: string
    encryptionIv?: string
    encryptionAlgorithm?: string
  }
}

export type CreatedDocument = {
  id: string
  title?: string
  originalFilename?: string
  status: string
  createdAt?: string
  updatedAt?: string
  pageCount?: number
  encryptionSalt?: string
  encryptionIv?: string
  encryptionAlgorithm?: string
  verificationEnvelopeHash?: string
}

export type VerificationResult = {
  verified: boolean
  documentHash: string
  verification?: {
    envelopeHash?: string
    signatureValid?: boolean
    signedAt?: string
    envelope?: {
      document?: {
        signedAt?: string
      }
      signatureRequest?: {
        signerFullName?: string
        signerHolderDid?: string
      }
    }
    anchor?: {
      checked?: boolean
      anchored?: boolean
      chainId?: string | number
      reason?: string
    }
  }
}

export type ApiValidationIssue = {
  path?: Array<string | number>
  message?: string
}

export type DOMRectShape = { x: number; y: number; width: number; height: number }


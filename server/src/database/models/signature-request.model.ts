import {
  DataTypes,
  Model,
  type CreationOptional,
  type ForeignKey,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from "sequelize";
import type { Document } from "./document.model";
import type { User } from "./user.model";

export type SignatureRequestStatus = "pending" | "signed" | "declined" | "cancelled";

export class SignatureRequest extends Model<
  InferAttributes<SignatureRequest>,
  InferCreationAttributes<SignatureRequest>
> {
  declare id: CreationOptional<string>;
  declare documentId: ForeignKey<Document["id"]>;
  declare creatorUserId: ForeignKey<User["id"]>;
  declare signerUserId: ForeignKey<User["id"]> | null;
  declare signerEmail: string;
  declare pageNumber: number;
  declare x: number;
  declare y: number;
  declare width: number;
  declare height: number;
  declare pageWidth: number;
  declare pageHeight: number;
  declare ndiProofThreadId: CreationOptional<string | null>;
  declare signerHolderDid: CreationOptional<string | null>;
  declare signerFullName: CreationOptional<string | null>;
  declare ndiSignatureImage: CreationOptional<string | null>;
  declare ndiProofReceivedAt: CreationOptional<Date | null>;
  declare status: CreationOptional<SignatureRequestStatus>;
  declare requestedAt: CreationOptional<Date>;
  declare signedAt: Date | null;
  declare declinedAt: Date | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  toPublicData(document?: Document | null) {
    return {
      id: this.id,
      documentId: this.documentId,
      creatorUserId: this.creatorUserId,
      signerUserId: this.signerUserId,
      signerEmail: this.signerEmail,
      placement: {
        pageNumber: this.pageNumber,
        x: this.x,
        y: this.y,
        width: this.width,
        height: this.height,
        pageWidth: this.pageWidth,
        pageHeight: this.pageHeight,
      },
      status: this.status,
      ndiProofThreadId: this.ndiProofThreadId,
      signerHolderDid: this.signerHolderDid,
      signerFullName: this.signerFullName,
      hasNdiSignatureImage: Boolean(this.ndiSignatureImage),
      ndiProofReceivedAt: this.ndiProofReceivedAt,
      requestedAt: this.requestedAt,
      signedAt: this.signedAt,
      declinedAt: this.declinedAt,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      document: document?.toSummary(),
    };
  }
}

export function initSignatureRequestModel(sequelize: Sequelize): void {
  SignatureRequest.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      documentId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      creatorUserId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      signerUserId: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      signerEmail: {
        type: DataTypes.STRING(320),
        allowNull: false,
      },
      pageNumber: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      x: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      y: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      width: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      height: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      pageWidth: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      pageHeight: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      ndiProofThreadId: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      signerHolderDid: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      signerFullName: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      ndiSignatureImage: {
        type: DataTypes.TEXT("long"),
        allowNull: true,
      },
      ndiProofReceivedAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM("pending", "signed", "declined", "cancelled"),
        allowNull: false,
        defaultValue: "pending",
      },
      requestedAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      signedAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      declinedAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      createdAt: DataTypes.DATE,
      updatedAt: DataTypes.DATE,
    },
    {
      sequelize,
      tableName: "signature_requests",
      indexes: [
        { fields: ["document_id"] },
        { fields: ["creator_user_id"] },
        { fields: ["signer_email"] },
        { fields: ["ndi_proof_thread_id"] },
        { fields: ["status"] },
      ],
    },
  );
}

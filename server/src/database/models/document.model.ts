import {
  DataTypes,
  Model,
  type CreationOptional,
  type ForeignKey,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from "sequelize";
import type { User } from "./user.model";

export type DocumentStatus = "pending" | "completed" | "cancelled";

export class Document extends Model<InferAttributes<Document>, InferCreationAttributes<Document>> {
  declare id: CreationOptional<string>;
  declare creatorUserId: ForeignKey<User["id"]>;
  declare title: string;
  declare originalFilename: string;
  declare mimeType: string;
  declare fileSize: number;
  declare sha256Hash: string;
  declare pdfData: Buffer;
  declare pageCount: number;
  declare encryptionAlgorithm: CreationOptional<string | null>;
  declare encryptionSalt: CreationOptional<string | null>;
  declare encryptionIv: CreationOptional<string | null>;
  declare ciphertextSha256Hash: CreationOptional<string | null>;
  declare verificationEnvelopeHash: CreationOptional<string | null>;
  declare verificationEnvelope: CreationOptional<Record<string, unknown> | null>;
  declare verificationSignature: CreationOptional<string | null>;
  declare verificationSignerAddress: CreationOptional<string | null>;
  declare anchorChainId: CreationOptional<number | null>;
  declare anchorContractAddress: CreationOptional<string | null>;
  declare anchorTransactionHash: CreationOptional<string | null>;
  declare status: CreationOptional<DocumentStatus>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  toSummary() {
    return {
      id: this.id,
      creatorUserId: this.creatorUserId,
      title: this.title,
      originalFilename: this.originalFilename,
      mimeType: this.mimeType,
      fileSize: this.fileSize,
      sha256Hash: this.sha256Hash,
      pageCount: this.pageCount,
      encryptionAlgorithm: this.encryptionAlgorithm,
      encryptionSalt: this.encryptionSalt,
      encryptionIv: this.encryptionIv,
      ciphertextSha256Hash: this.ciphertextSha256Hash,
      status: this.status,
      verificationEnvelopeHash: this.verificationEnvelopeHash,
      verificationSignerAddress: this.verificationSignerAddress,
      anchorChainId: this.anchorChainId,
      anchorContractAddress: this.anchorContractAddress,
      anchorTransactionHash: this.anchorTransactionHash,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}

export function initDocumentModel(sequelize: Sequelize): void {
  Document.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      creatorUserId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      title: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      originalFilename: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      mimeType: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },
      fileSize: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      sha256Hash: {
        type: DataTypes.STRING(64),
        allowNull: false,
      },
      pdfData: {
        type: DataTypes.BLOB("long"),
        allowNull: false,
      },
      pageCount: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      encryptionAlgorithm: {
        type: DataTypes.STRING(64),
        allowNull: true,
      },
      encryptionSalt: {
        type: DataTypes.STRING(128),
        allowNull: true,
      },
      encryptionIv: {
        type: DataTypes.STRING(128),
        allowNull: true,
      },
      ciphertextSha256Hash: {
        type: DataTypes.STRING(64),
        allowNull: true,
      },
      verificationEnvelopeHash: {
        type: DataTypes.STRING(64),
        allowNull: true,
      },
      verificationEnvelope: {
        type: DataTypes.JSONB,
        allowNull: true,
      },
      verificationSignature: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      verificationSignerAddress: {
        type: DataTypes.STRING(42),
        allowNull: true,
      },
      anchorChainId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      anchorContractAddress: {
        type: DataTypes.STRING(42),
        allowNull: true,
      },
      anchorTransactionHash: {
        type: DataTypes.STRING(66),
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM("pending", "completed", "cancelled"),
        allowNull: false,
        defaultValue: "pending",
      },
      createdAt: DataTypes.DATE,
      updatedAt: DataTypes.DATE,
    },
    {
      sequelize,
      tableName: "documents",
      indexes: [
        { fields: ["creator_user_id"] },
        { fields: ["sha256_hash"] },
        { fields: ["verification_envelope_hash"] },
        { fields: ["status"] },
      ],
    },
  );
}

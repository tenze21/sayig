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
      status: this.status,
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
        { fields: ["status"] },
      ],
    },
  );
}

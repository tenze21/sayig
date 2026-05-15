import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from "sequelize";

export interface WalletKdfParams {
  algorithm: "argon2id";
  iterations: number;
  parallelism: number;
  memorySize: number;
  hashLength: number;
}

export class User extends Model<InferAttributes<User>, InferCreationAttributes<User>> {
  declare id: CreationOptional<string>;
  declare email: string;
  declare passwordHash: string;
  declare publicAddress: string;
  declare encryptedPrivateKey: string;
  declare encryptionSalt: string;
  declare encryptionNonce: string;
  declare encryptionTag: string;
  declare kdfParams: WalletKdfParams;
  declare signatureImageMime: string | null;
  declare signatureImageData: Buffer | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  toPublicData() {
    return {
      id: this.id,
      email: this.email,
      publicAddress: this.publicAddress,
      hasSignatureImage: Boolean(this.signatureImageData),
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}

export function initUserModel(sequelize: Sequelize): void {
  User.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      email: {
        type: DataTypes.STRING(320),
        allowNull: false,
        unique: true,
      },
      passwordHash: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      publicAddress: {
        type: DataTypes.STRING(42),
        allowNull: false,
        unique: true,
      },
      encryptedPrivateKey: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      encryptionSalt: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      encryptionNonce: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      encryptionTag: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      kdfParams: {
        type: DataTypes.JSONB,
        allowNull: false,
      },
      signatureImageMime: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      signatureImageData: {
        type: DataTypes.BLOB("long"),
        allowNull: true,
      },
      createdAt: DataTypes.DATE,
      updatedAt: DataTypes.DATE,
    },
    {
      sequelize,
      tableName: "users",
      indexes: [
        { unique: true, fields: ["email"] },
        { unique: true, fields: ["public_address"] },
      ],
    },
  );
}

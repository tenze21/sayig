"use strict";

/** @type {import("sequelize-cli").Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const tables = await queryInterface.showAllTables();

    if (!tables.includes("users")) {
      await queryInterface.createTable("users", {
        id: {
          type: Sequelize.UUID,
          defaultValue: Sequelize.literal("gen_random_uuid()"),
          primaryKey: true,
          allowNull: false,
        },
        email: {
          type: Sequelize.STRING(320),
          allowNull: false,
          unique: true,
        },
        password_hash: {
          type: Sequelize.STRING,
          allowNull: false,
        },
        public_address: {
          type: Sequelize.STRING(42),
          allowNull: false,
          unique: true,
        },
        encrypted_private_key: {
          type: Sequelize.TEXT,
          allowNull: false,
        },
        encryption_salt: {
          type: Sequelize.STRING,
          allowNull: false,
        },
        encryption_nonce: {
          type: Sequelize.STRING,
          allowNull: false,
        },
        encryption_tag: {
          type: Sequelize.STRING,
          allowNull: false,
        },
        kdf_params: {
          type: Sequelize.JSONB,
          allowNull: false,
        },
        signature_image_mime: {
          type: Sequelize.STRING(100),
          allowNull: true,
        },
        signature_image_data: {
          type: Sequelize.BLOB("long"),
          allowNull: true,
        },
        created_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.fn("NOW"),
        },
        updated_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.fn("NOW"),
        },
      });
    }

    const indexes = await queryInterface.showIndex("users");
    const hasEmailIndex = indexes.some((index) => index.name === "users_email");
    const hasPublicAddressIndex = indexes.some((index) => index.name === "users_public_address");

    if (!hasEmailIndex) {
      await queryInterface.addIndex("users", ["email"], { unique: true });
    }

    if (!hasPublicAddressIndex) {
      await queryInterface.addIndex("users", ["public_address"], { unique: true });
    }
  },

  async down(queryInterface) {
    await queryInterface.dropTable("users");
  },
};

"use strict";

/** @type {import("sequelize-cli").Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const documents = await queryInterface.describeTable("documents");
    const signatureRequests = await queryInterface.describeTable("signature_requests");

    const documentColumns = {
      encryption_algorithm: { type: Sequelize.STRING(64), allowNull: true },
      encryption_salt: { type: Sequelize.STRING(128), allowNull: true },
      encryption_iv: { type: Sequelize.STRING(128), allowNull: true },
      ciphertext_sha256_hash: { type: Sequelize.STRING(64), allowNull: true },
    };

    for (const [name, definition] of Object.entries(documentColumns)) {
      if (!documents[name]) {
        await queryInterface.addColumn("documents", name, definition);
      }
    }

    if (!signatureRequests.ndi_signature_image) {
      await queryInterface.addColumn("signature_requests", "ndi_signature_image", {
        type: Sequelize.TEXT("long"),
        allowNull: true,
      });
    }

    if (!signatureRequests.ndi_proof_received_at) {
      await queryInterface.addColumn("signature_requests", "ndi_proof_received_at", {
        type: Sequelize.DATE,
        allowNull: true,
      });
    }

    const indexes = await queryInterface.showIndex("documents");
    if (!indexes.some((index) => index.name === "documents_ciphertext_sha256_hash")) {
      await queryInterface.addIndex("documents", ["ciphertext_sha256_hash"]);
    }
  },

  async down(queryInterface) {
    await queryInterface.removeIndex("documents", ["ciphertext_sha256_hash"]);
    await queryInterface.removeColumn("signature_requests", "ndi_proof_received_at");
    await queryInterface.removeColumn("signature_requests", "ndi_signature_image");
    await queryInterface.removeColumn("documents", "ciphertext_sha256_hash");
    await queryInterface.removeColumn("documents", "encryption_iv");
    await queryInterface.removeColumn("documents", "encryption_salt");
    await queryInterface.removeColumn("documents", "encryption_algorithm");
  },
};

"use strict";

/** @type {import("sequelize-cli").Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable("documents");

    const columns = {
      verification_envelope_hash: { type: Sequelize.STRING(64), allowNull: true },
      verification_envelope: { type: Sequelize.JSONB, allowNull: true },
      verification_signature: { type: Sequelize.TEXT, allowNull: true },
      verification_signer_address: { type: Sequelize.STRING(42), allowNull: true },
      anchor_chain_id: { type: Sequelize.INTEGER, allowNull: true },
      anchor_contract_address: { type: Sequelize.STRING(42), allowNull: true },
      anchor_transaction_hash: { type: Sequelize.STRING(66), allowNull: true },
    };

    for (const [name, definition] of Object.entries(columns)) {
      if (!table[name]) {
        await queryInterface.addColumn("documents", name, definition);
      }
    }

    const indexes = await queryInterface.showIndex("documents");
    if (!indexes.some((index) => index.name === "documents_sha256_hash")) {
      await queryInterface.addIndex("documents", ["sha256_hash"]);
    }
    if (!indexes.some((index) => index.name === "documents_verification_envelope_hash")) {
      await queryInterface.addIndex("documents", ["verification_envelope_hash"]);
    }
  },

  async down(queryInterface) {
    await queryInterface.removeIndex("documents", ["verification_envelope_hash"]);
    await queryInterface.removeIndex("documents", ["sha256_hash"]);
    await queryInterface.removeColumn("documents", "anchor_transaction_hash");
    await queryInterface.removeColumn("documents", "anchor_contract_address");
    await queryInterface.removeColumn("documents", "anchor_chain_id");
    await queryInterface.removeColumn("documents", "verification_signer_address");
    await queryInterface.removeColumn("documents", "verification_signature");
    await queryInterface.removeColumn("documents", "verification_envelope");
    await queryInterface.removeColumn("documents", "verification_envelope_hash");
  },
};

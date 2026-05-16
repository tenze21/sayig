"use strict";

/** @type {import("sequelize-cli").Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("documents", "verification_envelope_hash", {
      type: Sequelize.STRING(64),
      allowNull: true,
    });

    await queryInterface.addColumn("documents", "verification_envelope", {
      type: Sequelize.JSONB,
      allowNull: true,
    });

    await queryInterface.addColumn("documents", "verification_signature", {
      type: Sequelize.TEXT,
      allowNull: true,
    });

    await queryInterface.addColumn("documents", "verification_signer_address", {
      type: Sequelize.STRING(42),
      allowNull: true,
    });

    await queryInterface.addColumn("documents", "anchor_chain_id", {
      type: Sequelize.INTEGER,
      allowNull: true,
    });

    await queryInterface.addColumn("documents", "anchor_contract_address", {
      type: Sequelize.STRING(42),
      allowNull: true,
    });

    await queryInterface.addColumn("documents", "anchor_transaction_hash", {
      type: Sequelize.STRING(66),
      allowNull: true,
    });

    await queryInterface.addIndex("documents", ["sha256_hash"]);
    await queryInterface.addIndex("documents", ["verification_envelope_hash"]);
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

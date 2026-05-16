"use strict";

/** @type {import("sequelize-cli").Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable("signature_requests");

    if (!table.ndi_proof_thread_id) {
      await queryInterface.addColumn("signature_requests", "ndi_proof_thread_id", {
        type: Sequelize.STRING(100),
        allowNull: true,
      });
    }

    if (!table.signer_holder_did) {
      await queryInterface.addColumn("signature_requests", "signer_holder_did", {
        type: Sequelize.STRING(255),
        allowNull: true,
      });
    }

    const indexes = await queryInterface.showIndex("signature_requests");
    if (!indexes.some((index) => index.name === "signature_requests_ndi_proof_thread_id")) {
      await queryInterface.addIndex("signature_requests", ["ndi_proof_thread_id"]);
    }
  },

  async down(queryInterface) {
    await queryInterface.removeIndex("signature_requests", ["ndi_proof_thread_id"]);
    await queryInterface.removeColumn("signature_requests", "signer_holder_did");
    await queryInterface.removeColumn("signature_requests", "ndi_proof_thread_id");
  },
};

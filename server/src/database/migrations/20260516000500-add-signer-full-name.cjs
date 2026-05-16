"use strict";

/** @type {import("sequelize-cli").Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable("signature_requests");

    if (!table.signer_full_name) {
      await queryInterface.addColumn("signature_requests", "signer_full_name", {
        type: Sequelize.STRING(255),
        allowNull: true,
      });
    }
  },

  async down(queryInterface) {
    await queryInterface.removeColumn("signature_requests", "signer_full_name");
  },
};

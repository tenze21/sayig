"use strict";

/** @type {import("sequelize-cli").Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const tables = await queryInterface.showAllTables();

    if (!tables.includes("documents")) {
      await queryInterface.createTable("documents", {
        id: {
          type: Sequelize.UUID,
          defaultValue: Sequelize.literal("gen_random_uuid()"),
          primaryKey: true,
          allowNull: false,
        },
        creator_user_id: {
          type: Sequelize.UUID,
          allowNull: false,
          references: {
            model: "users",
            key: "id",
          },
          onUpdate: "CASCADE",
          onDelete: "CASCADE",
        },
        title: {
          type: Sequelize.STRING(255),
          allowNull: false,
        },
        original_filename: {
          type: Sequelize.STRING(255),
          allowNull: false,
        },
        mime_type: {
          type: Sequelize.STRING(100),
          allowNull: false,
        },
        file_size: {
          type: Sequelize.INTEGER,
          allowNull: false,
        },
        sha256_hash: {
          type: Sequelize.STRING(64),
          allowNull: false,
        },
        pdf_data: {
          type: Sequelize.BLOB("long"),
          allowNull: false,
        },
        page_count: {
          type: Sequelize.INTEGER,
          allowNull: false,
        },
        status: {
          type: Sequelize.ENUM("pending", "completed", "cancelled"),
          allowNull: false,
          defaultValue: "pending",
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

    if (!tables.includes("signature_requests")) {
      await queryInterface.createTable("signature_requests", {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.literal("gen_random_uuid()"),
        primaryKey: true,
        allowNull: false,
      },
      document_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: "documents",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      creator_user_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: "users",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      signer_user_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: {
          model: "users",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "SET NULL",
      },
      signer_email: {
        type: Sequelize.STRING(320),
        allowNull: false,
      },
      page_number: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      x: {
        type: Sequelize.FLOAT,
        allowNull: false,
      },
      y: {
        type: Sequelize.FLOAT,
        allowNull: false,
      },
      width: {
        type: Sequelize.FLOAT,
        allowNull: false,
      },
      height: {
        type: Sequelize.FLOAT,
        allowNull: false,
      },
      page_width: {
        type: Sequelize.FLOAT,
        allowNull: false,
      },
      page_height: {
        type: Sequelize.FLOAT,
        allowNull: false,
      },
      status: {
        type: Sequelize.ENUM("pending", "signed", "declined", "cancelled"),
        allowNull: false,
        defaultValue: "pending",
      },
      requested_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.fn("NOW"),
      },
      signed_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      declined_at: {
        type: Sequelize.DATE,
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

    const documentIndexes = await queryInterface.showIndex("documents");
    const requestIndexes = await queryInterface.showIndex("signature_requests");

    if (!documentIndexes.some((index) => index.name === "documents_creator_user_id")) {
      await queryInterface.addIndex("documents", ["creator_user_id"]);
    }
    if (!documentIndexes.some((index) => index.name === "documents_status")) {
      await queryInterface.addIndex("documents", ["status"]);
    }
    if (!requestIndexes.some((index) => index.name === "signature_requests_document_id")) {
      await queryInterface.addIndex("signature_requests", ["document_id"]);
    }
    if (!requestIndexes.some((index) => index.name === "signature_requests_creator_user_id")) {
      await queryInterface.addIndex("signature_requests", ["creator_user_id"]);
    }
    if (!requestIndexes.some((index) => index.name === "signature_requests_signer_email")) {
      await queryInterface.addIndex("signature_requests", ["signer_email"]);
    }
    if (!requestIndexes.some((index) => index.name === "signature_requests_status")) {
      await queryInterface.addIndex("signature_requests", ["status"]);
    }
  },

  async down(queryInterface) {
    await queryInterface.dropTable("signature_requests");
    await queryInterface.dropTable("documents");
    await queryInterface.sequelize.query("DROP TYPE IF EXISTS enum_signature_requests_status;");
    await queryInterface.sequelize.query("DROP TYPE IF EXISTS enum_documents_status;");
  },
};

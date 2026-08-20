const { DataTypes } = require("sequelize");
const { ensureColumn } = require("../migration-utils");

module.exports = {
  name: "202604260001-add-payment-provider-fields",
  async up({ queryInterface }) {
    await ensureColumn(queryInterface, "payments", "paymentProvider", {
      type: DataTypes.STRING,
      allowNull: true,
    });

    await ensureColumn(queryInterface, "payments", "providerTransactionId", {
      type: DataTypes.STRING,
      allowNull: true,
    });
  },
  async down() {},
};

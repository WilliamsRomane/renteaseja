const { DataTypes } = require("sequelize");
const { ensureColumn } = require("../migration-utils");

module.exports = {
  name: "202604260002-add-landlord-payout-fields",
  async up({ queryInterface }) {
    const nullableString = {
      type: DataTypes.STRING,
      allowNull: true,
    };

    await ensureColumn(queryInterface, "users", "flwSubaccountId", nullableString);
    await ensureColumn(queryInterface, "users", "flwPayoutCountry", nullableString);
    await ensureColumn(queryInterface, "users", "flwPayoutBankCode", nullableString);
    await ensureColumn(queryInterface, "users", "flwPayoutBankName", nullableString);
    await ensureColumn(queryInterface, "users", "flwPayoutAccountNumber", nullableString);
    await ensureColumn(queryInterface, "users", "flwPayoutBusinessName", nullableString);
    await ensureColumn(queryInterface, "users", "flwPayoutBusinessMobile", nullableString);
    await ensureColumn(queryInterface, "users", "flwPayoutBranchCode", nullableString);
    await ensureColumn(queryInterface, "users", "flwPayoutSwiftCode", nullableString);
    await ensureColumn(queryInterface, "users", "flwPayoutRoutingNumber", nullableString);
  },
  async down() {},
};

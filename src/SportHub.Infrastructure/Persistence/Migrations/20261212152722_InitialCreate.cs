using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace SportHub.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class InitialCreate : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "account",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_name = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    normalized_user_name = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    email = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                    normalized_email = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                    email_confirmed = table.Column<bool>(type: "boolean", nullable: false),
                    password_hash = table.Column<string>(type: "text", nullable: true),
                    security_stamp = table.Column<string>(type: "text", nullable: true),
                    concurrency_stamp = table.Column<string>(type: "text", nullable: true),
                    phone_number = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    phone_number_confirmed = table.Column<bool>(type: "boolean", nullable: false),
                    two_factor_enabled = table.Column<bool>(type: "boolean", nullable: false),
                    lockout_end = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    lockout_enabled = table.Column<bool>(type: "boolean", nullable: false),
                    access_failed_count = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_account", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "account_role",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    normalized_name = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    concurrency_stamp = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_account_role", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "court",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false),
                    court_number = table.Column<int>(type: "integer", nullable: false),
                    name = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    description = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_court", x => x.id);
                    table.CheckConstraint("ck_court_number", "court_number BETWEEN 1 AND 6");
                });

            migrationBuilder.CreateTable(
                name: "system_pricing_config",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false),
                    open_hour = table.Column<int>(type: "integer", nullable: false),
                    close_hour = table.Column<int>(type: "integer", nullable: false),
                    peak_start_hour = table.Column<int>(type: "integer", nullable: false),
                    peak_end_hour = table.Column<int>(type: "integer", nullable: false),
                    normal_price_free = table.Column<int>(type: "integer", nullable: false),
                    peak_price_free = table.Column<int>(type: "integer", nullable: false),
                    normal_price_pro = table.Column<int>(type: "integer", nullable: false),
                    peak_price_pro = table.Column<int>(type: "integer", nullable: false),
                    pro_plan_price = table.Column<int>(type: "integer", nullable: false),
                    pro_duration_days = table.Column<int>(type: "integer", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_system_pricing_config", x => x.id);
                    table.CheckConstraint("ck_price", "normal_price_free > 0 AND normal_price_free % 1000 = 0 AND peak_price_free > 0 AND peak_price_free % 1000 = 0 AND normal_price_pro > 0 AND normal_price_pro % 1000 = 0 AND peak_price_pro > 0 AND peak_price_pro % 1000 = 0 AND pro_plan_price > 0 AND pro_plan_price % 1000 = 0");
                });

            migrationBuilder.CreateTable(
                name: "account_claim",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    claim_type = table.Column<string>(type: "text", nullable: true),
                    claim_value = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_account_claim", x => x.id);
                    table.ForeignKey(
                        name: "fk_account_claim_asp_net_users_user_id",
                        column: x => x.user_id,
                        principalTable: "account",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "account_login",
                columns: table => new
                {
                    login_provider = table.Column<string>(type: "text", nullable: false),
                    provider_key = table.Column<string>(type: "text", nullable: false),
                    provider_display_name = table.Column<string>(type: "text", nullable: true),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_account_login", x => new { x.login_provider, x.provider_key });
                    table.ForeignKey(
                        name: "fk_account_login_asp_net_users_user_id",
                        column: x => x.user_id,
                        principalTable: "account",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "account_token",
                columns: table => new
                {
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    login_provider = table.Column<string>(type: "text", nullable: false),
                    name = table.Column<string>(type: "text", nullable: false),
                    value = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_account_token", x => new { x.user_id, x.login_provider, x.name });
                    table.ForeignKey(
                        name: "fk_account_token_asp_net_users_user_id",
                        column: x => x.user_id,
                        principalTable: "account",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "users",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    full_name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    pro_expires_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_users", x => x.id);
                    table.ForeignKey(
                        name: "fk_users_account",
                        column: x => x.id,
                        principalTable: "account",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "account_role_claim",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    role_id = table.Column<Guid>(type: "uuid", nullable: false),
                    claim_type = table.Column<string>(type: "text", nullable: true),
                    claim_value = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_account_role_claim", x => x.id);
                    table.ForeignKey(
                        name: "fk_account_role_claim_asp_net_roles_role_id",
                        column: x => x.role_id,
                        principalTable: "account_role",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "account_user_role",
                columns: table => new
                {
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    role_id = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_account_user_role", x => new { x.user_id, x.role_id });
                    table.ForeignKey(
                        name: "fk_account_user_role_asp_net_roles_role_id",
                        column: x => x.role_id,
                        principalTable: "account_role",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_account_user_role_asp_net_users_user_id",
                        column: x => x.user_id,
                        principalTable: "account",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "audit_log",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    actor_user_id = table.Column<Guid>(type: "uuid", nullable: true),
                    action_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    entity_name = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    entity_id = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    old_value_json = table.Column<string>(type: "jsonb", nullable: true),
                    new_value_json = table.Column<string>(type: "jsonb", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_audit_log", x => x.id);
                    table.ForeignKey(
                        name: "fk_audit_log_actor",
                        column: x => x.actor_user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "booking_order",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_id = table.Column<Guid>(type: "uuid", nullable: true),
                    walk_in_name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    walk_in_phone = table.Column<string>(type: "character varying(15)", maxLength: 15, nullable: true),
                    play_date = table.Column<DateOnly>(type: "date", nullable: false),
                    booking_channel = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    applied_tier = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    check_in_code = table.Column<string>(type: "character(6)", fixedLength: true, maxLength: 6, nullable: false),
                    is_code_active = table.Column<bool>(type: "boolean", nullable: false),
                    qr_payload = table.Column<string>(type: "text", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_booking_order", x => x.id);
                    table.ForeignKey(
                        name: "fk_booking_order_user",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "membership_order",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    amount_paid = table.Column<int>(type: "integer", nullable: false),
                    payment_method = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    previous_expires_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    new_expires_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_membership_order", x => x.id);
                    table.ForeignKey(
                        name: "fk_membership_order_user",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "refresh_token",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    token_hash = table.Column<string>(type: "character(64)", fixedLength: true, maxLength: 64, nullable: false),
                    expires_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    revoked_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    replaced_by_token_id = table.Column<Guid>(type: "uuid", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_refresh_token", x => x.id);
                    table.ForeignKey(
                        name: "fk_refresh_token_user",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "booking_court_item",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    booking_order_id = table.Column<Guid>(type: "uuid", nullable: false),
                    court_id = table.Column<int>(type: "integer", nullable: false),
                    start_time = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    end_time = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    item_paid_amount = table.Column<int>(type: "integer", nullable: false),
                    refunded_amount = table.Column<int>(type: "integer", nullable: false),
                    item_status = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    checked_in_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    cancelled_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_booking_court_item", x => x.id);
                    table.CheckConstraint("ck_item_money", "item_paid_amount >= 0 AND refunded_amount >= 0 AND refunded_amount <= item_paid_amount");
                    table.CheckConstraint("ck_item_state", "item_status IN ('CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED_BY_USER', 'CANCELLED_BY_OWNER', 'NO_SHOW_CANCELLED') AND (item_status NOT IN ('CHECKED_IN', 'COMPLETED') OR checked_in_at IS NOT NULL) AND (item_status NOT IN ('CANCELLED_BY_USER', 'CANCELLED_BY_OWNER', 'NO_SHOW_CANCELLED') OR cancelled_at IS NOT NULL)");
                    table.ForeignKey(
                        name: "fk_booking_court_item_court",
                        column: x => x.court_id,
                        principalTable: "court",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_booking_court_item_order",
                        column: x => x.booking_order_id,
                        principalTable: "booking_order",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "booking_slot",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    booking_court_item_id = table.Column<Guid>(type: "uuid", nullable: false),
                    court_id = table.Column<int>(type: "integer", nullable: false),
                    play_date = table.Column<DateOnly>(type: "date", nullable: false),
                    slot_hour = table.Column<short>(type: "smallint", nullable: false),
                    applied_unit_price = table.Column<int>(type: "integer", nullable: false),
                    is_active_slot = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_booking_slot", x => x.id);
                    table.CheckConstraint("ck_slot_hour", "slot_hour BETWEEN 0 AND 23");
                    table.CheckConstraint("ck_slot_price", "applied_unit_price > 0 AND applied_unit_price % 1000 = 0");
                    table.ForeignKey(
                        name: "fk_booking_slot_court",
                        column: x => x.court_id,
                        principalTable: "court",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_booking_slot_item",
                        column: x => x.booking_court_item_id,
                        principalTable: "booking_court_item",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "payment_transaction",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    booking_order_id = table.Column<Guid>(type: "uuid", nullable: true),
                    booking_court_item_id = table.Column<Guid>(type: "uuid", nullable: true),
                    membership_order_id = table.Column<Guid>(type: "uuid", nullable: true),
                    tx_type = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    amount = table.Column<int>(type: "integer", nullable: false),
                    qr_reference = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_payment_transaction", x => x.id);
                    table.CheckConstraint("ck_payment_amount", "amount > 0");
                    table.ForeignKey(
                        name: "fk_payment_transaction_item",
                        column: x => x.booking_court_item_id,
                        principalTable: "booking_court_item",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_payment_transaction_membership",
                        column: x => x.membership_order_id,
                        principalTable: "membership_order",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_payment_transaction_order",
                        column: x => x.booking_order_id,
                        principalTable: "booking_order",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.InsertData(
                table: "account_role",
                columns: new[] { "id", "concurrency_stamp", "name", "normalized_name" },
                values: new object[,]
                {
                    { new Guid("8f0c2a51-3c9e-4a7e-9a55-1f6d6b0c0001"), "role-customer", "CUSTOMER", "CUSTOMER" },
                    { new Guid("8f0c2a51-3c9e-4a7e-9a55-1f6d6b0c0002"), "role-owner", "OWNER", "OWNER" }
                });

            migrationBuilder.InsertData(
                table: "court",
                columns: new[] { "id", "court_number", "description", "name" },
                values: new object[,]
                {
                    { 1, 1, null, "Sân 1" },
                    { 2, 2, null, "Sân 2" },
                    { 3, 3, null, "Sân 3" },
                    { 4, 4, null, "Sân 4" },
                    { 5, 5, null, "Sân 5" },
                    { 6, 6, null, "Sân 6" }
                });

            migrationBuilder.InsertData(
                table: "system_pricing_config",
                columns: new[] { "id", "close_hour", "normal_price_free", "normal_price_pro", "open_hour", "peak_end_hour", "peak_price_free", "peak_price_pro", "peak_start_hour", "pro_duration_days", "pro_plan_price", "updated_at" },
                values: new object[] { 1, 22, 80000, 50000, 8, 21, 120000, 80000, 17, 30, 199000, new DateTimeOffset(new DateTime(2026, 12, 7, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)) });

            migrationBuilder.CreateIndex(
                name: "ux_account_email",
                table: "account",
                column: "normalized_email",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ux_account_phone",
                table: "account",
                column: "phone_number",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ux_account_user_name",
                table: "account",
                column: "normalized_user_name",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_account_claim_user_id",
                table: "account_claim",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "ix_account_login_user_id",
                table: "account_login",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "ux_account_role_name",
                table: "account_role",
                column: "normalized_name",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_account_role_claim_role_id",
                table: "account_role_claim",
                column: "role_id");

            migrationBuilder.CreateIndex(
                name: "ix_account_user_role_role_id",
                table: "account_user_role",
                column: "role_id");

            migrationBuilder.CreateIndex(
                name: "ix_audit_log_actor_user_id",
                table: "audit_log",
                column: "actor_user_id");

            migrationBuilder.CreateIndex(
                name: "ix_booking_court_item_booking_order_id",
                table: "booking_court_item",
                column: "booking_order_id");

            migrationBuilder.CreateIndex(
                name: "ix_booking_court_item_court_id",
                table: "booking_court_item",
                column: "court_id");

            migrationBuilder.CreateIndex(
                name: "ix_booking_order_user_id",
                table: "booking_order",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "ux_order_checkin_code_active",
                table: "booking_order",
                column: "check_in_code",
                unique: true,
                filter: "is_code_active");

            migrationBuilder.CreateIndex(
                name: "ix_booking_slot_booking_court_item_id",
                table: "booking_slot",
                column: "booking_court_item_id");

            migrationBuilder.CreateIndex(
                name: "ux_booking_slot_active",
                table: "booking_slot",
                columns: new[] { "court_id", "play_date", "slot_hour" },
                unique: true,
                filter: "is_active_slot");

            migrationBuilder.CreateIndex(
                name: "ux_court_number",
                table: "court",
                column: "court_number",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_membership_order_user_id",
                table: "membership_order",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "ix_payment_transaction_booking_court_item_id",
                table: "payment_transaction",
                column: "booking_court_item_id");

            migrationBuilder.CreateIndex(
                name: "ix_payment_transaction_booking_order_id",
                table: "payment_transaction",
                column: "booking_order_id");

            migrationBuilder.CreateIndex(
                name: "ix_payment_transaction_membership_order_id",
                table: "payment_transaction",
                column: "membership_order_id");

            migrationBuilder.CreateIndex(
                name: "ix_refresh_token_user_id",
                table: "refresh_token",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "ux_refresh_token_hash",
                table: "refresh_token",
                column: "token_hash",
                unique: true);

            // Chứng từ và nhật ký chỉ thêm: chặn UPDATE, DELETE (file 04 mục 1, mục 4)
            migrationBuilder.Sql(@"
                CREATE FUNCTION fn_block_update_delete() RETURNS trigger AS $$
                BEGIN
                    RAISE EXCEPTION 'Bảng % chỉ cho phép thêm, không sửa hoặc xóa', TG_TABLE_NAME;
                END;
                $$ LANGUAGE plpgsql;

                CREATE TRIGGER trg_payment_transaction_append_only
                    BEFORE UPDATE OR DELETE ON payment_transaction
                    FOR EACH ROW EXECUTE FUNCTION fn_block_update_delete();

                CREATE TRIGGER trg_audit_log_append_only
                    BEFORE UPDATE OR DELETE ON audit_log
                    FOR EACH ROW EXECUTE FUNCTION fn_block_update_delete();
            ");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {

            migrationBuilder.Sql(@"
                DROP TRIGGER IF EXISTS trg_audit_log_append_only ON audit_log;
                DROP TRIGGER IF EXISTS trg_payment_transaction_append_only ON payment_transaction;
                DROP FUNCTION IF EXISTS fn_block_update_delete();
            ");

            migrationBuilder.DropTable(
                name: "account_claim");

            migrationBuilder.DropTable(
                name: "account_login");

            migrationBuilder.DropTable(
                name: "account_role_claim");

            migrationBuilder.DropTable(
                name: "account_token");

            migrationBuilder.DropTable(
                name: "account_user_role");

            migrationBuilder.DropTable(
                name: "audit_log");

            migrationBuilder.DropTable(
                name: "booking_slot");

            migrationBuilder.DropTable(
                name: "payment_transaction");

            migrationBuilder.DropTable(
                name: "refresh_token");

            migrationBuilder.DropTable(
                name: "system_pricing_config");

            migrationBuilder.DropTable(
                name: "account_role");

            migrationBuilder.DropTable(
                name: "booking_court_item");

            migrationBuilder.DropTable(
                name: "membership_order");

            migrationBuilder.DropTable(
                name: "court");

            migrationBuilder.DropTable(
                name: "booking_order");

            migrationBuilder.DropTable(
                name: "users");

            migrationBuilder.DropTable(
                name: "account");
        }
    }
}

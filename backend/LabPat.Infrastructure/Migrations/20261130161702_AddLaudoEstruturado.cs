using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LabPat.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddLaudoEstruturado : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_TiposExame_LaboratorioId",
                table: "TiposExame");

            migrationBuilder.AddColumn<string>(
                name: "CodigoPadrao",
                table: "TiposExame",
                type: "nvarchar(40)",
                maxLength: 40,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Estrutura",
                table: "TemplatesLaudo",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Estrutura",
                table: "Laudos",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_TiposExame_LaboratorioId_CodigoPadrao",
                table: "TiposExame",
                columns: new[] { "LaboratorioId", "CodigoPadrao" },
                unique: true,
                filter: "[CodigoPadrao] IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_TiposExame_LaboratorioId_CodigoPadrao",
                table: "TiposExame");

            migrationBuilder.DropColumn(
                name: "CodigoPadrao",
                table: "TiposExame");

            migrationBuilder.DropColumn(
                name: "Estrutura",
                table: "TemplatesLaudo");

            migrationBuilder.DropColumn(
                name: "Estrutura",
                table: "Laudos");

            migrationBuilder.CreateIndex(
                name: "IX_TiposExame_LaboratorioId",
                table: "TiposExame",
                column: "LaboratorioId");
        }
    }
}

const swaggerJsdoc = require("swagger-jsdoc");

module.exports = swaggerJsdoc({
  definition: {
    openapi: "3.0.3",
    info: {
      title: "SEPOMEX Postal Codes API",
      version: "1.0.0",
      description:
        "API RESTful para gestión de códigos postales de México con caché en Redis (TTL 30 días) y persistencia en PostgreSQL.",
    },
    servers: [{ url: "/" }],
  },
  apis: ["./src/routes/*.js"],
});

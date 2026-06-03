import "reflect-metadata";
import express from "express";
import { InversifyExpressServer } from "inversify-express-utils";
import container from "../inversify.config.ts";
import "./controllers/lead.controller";

const server = new InversifyExpressServer(container);
server.setConfig((app) => {
    app.use(express.json());
});
server.build().listen(8000, () => console.log("Server started on port 8000"));
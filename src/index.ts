import express from "express";
import { config } from "dotenv";

import { MongoClient } from "mongodb";
config();

interface StatusObject {
	key: "primary";
	value: string;
}

async function run() {
	const client = new MongoClient(process.env.DB_URL, { tls: true });

	await client.connect();
	const db = client.db("lab-test-project");
	const collection = db.collection<StatusObject>("display");

	const app = express();
	app.get("/api/status", async (req, res) => {
		const statusObj = await collection.findOne({ key: "primary" });
		if (statusObj) {
			res.json(statusObj);
		} else {
			await collection.insertOne({ key: "primary", value: "default" });
			res.json({ key: "primary", value: "default" });
		}
	});

	app.use(express.static("./public/"));
	app.listen(3000, () => {
		console.log("Server is running on port 3000");
	});
}

run();

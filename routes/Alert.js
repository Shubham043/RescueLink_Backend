import {sendSos,getLocation} from "../controllers/Alert.js";
import { Router } from "express";
const route = Router();

route.post('/SOS',sendSos);
route.get('/SOS',getLocation);

export default route;
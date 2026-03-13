import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { MercadoPagoConfig, Payment } from 'mercadopago';
import nodemailer from 'nodemailer';
import cron from 'node-cron';

console.log("Imports successful!");
process.exit(0);

import type { RequestHandler } from "express";
import { passwordHelper } from "../../utils/passwordHelpers";
import { pool } from "../../config/db";



const register: RequestHandler = async (req, res, next) => {
    try {
        const { name, email, password, role } = req.body;
        const hashedPassword = passwordHelper.hashPassword(password);

        const result = await pool.query( `
        INSERT INTO users (name, email, password, role)
        VALUES ($1, $2, $3, $4)
        RETURNING id, name, email, role, created_at, updated_at
        `
        ,
        [name, email, hashedPassword, role],
    );
    res.send ({
        message: "User Registered Succesfully",
        data : result,

    });
    } catch (error : unknown) {

        res.send({

            message : error instanceof Error ? error.message : String(error),
            data: error,
        });
    }
}
export const authController = {
    register
}
import { pool } from "../../config/db";
import { passwordHelper } from "../../utils/passwordHelpers";
import type { IUser } from "./auth.interface";

const register = async (payLoad : IUser)=>{

    const {name, email , role, password} = payLoad;

     const hashedPassword = await passwordHelper.hashPassword(password);

        const result = await pool.query( `
        INSERT INTO users (name, email, password, role)
        VALUES ($1, $2, $3, $4)
        RETURNING id, name, email, role, created_at, updated_at
        `
        ,
        [name, email, hashedPassword, role || "attendee"],
    );
    console.log("db result:", result);
    return result.rows[0];
    
}

export const authService = {
    register
}
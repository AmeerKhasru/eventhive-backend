import { pool } from "../../config/db";
import { jwtHelpers } from "../../utils/jwtHelpers";
import { passwordHelpers } from '../../utils/passwordHelpers';
import type { IUser } from "./auth.interface";

const register = async (payLoad : IUser)=>{

    const {name, email , role, password} = payLoad;

     const hashedPassword = await passwordHelpers.hashPassword(password);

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

const login = async(email : string, password : string) => {

    const isUserExist = await pool.query(
        "SELECT * FROM users WHERE email = $1",
        [email]
    );
    const user = isUserExist.rows[0];
    if (!user || !passwordHelpers.compareHash(password, user.password)){

        const error = new Error("Invalid Email or Password");
        throw error;
        
    }
    const token = jwtHelpers.generateToken({
        id :user.id,
        email : user.email,
        role :user.role
    });

    return {user , token};
};

export const authService = {
    register,
    login,
}
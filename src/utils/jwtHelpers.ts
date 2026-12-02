import jwt, { type JwtPayload }  from "jsonwebtoken";
import config from '../config/index.js';



const generateToken = (payload : JwtPayload) => {

    return jwt.sign(payload, config.jwt_secret as string, {
        expiresIn: "7d",
    })
};

const verifyToken = (token: string)=>{
    return jwt.verify(token ,config.jwt_secret as string);
};

export const jwtHelpers = {
    generateToken,
    verifyToken
}

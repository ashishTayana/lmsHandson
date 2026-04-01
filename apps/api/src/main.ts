import "./config/load-env";
import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { ValidationPipe } from "@nestjs/common";
import { SwaggerModule, DocumentBuilder } from "@nestjs/swagger";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { GlobalExceptionFilter } from "./common/filters/global-exception.filter";

// Simple environment validation function
function validateEnvironment() {
  const requiredVars = [
    "DATABASE_URL",
    "JWT_SECRET",
    "AZURE_CLIENT_ID",
    "AZURE_TENANT_ID",
    "AZURE_CLIENT_SECRET",
  ];

  const missing = requiredVars.filter((varName) => !process.env[varName]);

  if (missing.length > 0) {
    console.error(
      "❌ Missing required environment variables:",
      missing.join(", ")
    );
    console.error(
      "💡 Please check your .env file and ensure all required variables are set"
    );
    if (process.env.NODE_ENV === "production") {
      process.exit(1);
    }
  } else {
    console.log("✅ All required environment variables are present");
  }
}

async function bootstrap() {
  // Validate environment variables before starting the application
  validateEnvironment();

  const app = await NestFactory.create(AppModule);

  // Security middleware - helmet for security headers
  if (process.env.NODE_ENV === "production") {
    app.use(
      helmet({
        contentSecurityPolicy: {
          directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            scriptSrc: ["'self'"],
            imgSrc: ["'self'", "data:", "https:"],
            connectSrc: [
              "'self'",
              "https://login.microsoftonline.com",
              "https://graph.microsoft.com",
            ],
            fontSrc: ["'self'"],
            objectSrc: ["'none'"],
            mediaSrc: ["'self'"],
            frameSrc: ["'none'"],
          },
        },
        crossOriginEmbedderPolicy: false, // Allow MSAL iframe communication
      })
    );
  } else {
    // Development mode - more permissive headers
    app.use(
      helmet({
        contentSecurityPolicy: false, // Disable CSP in development
        crossOriginEmbedderPolicy: false,
      })
    );
  }

  // Enable cookie parser for JWT extraction from cookies
  app.use(cookieParser());

  const corsEnabled = (process.env.CORS_ENABLED ?? "").toLowerCase() === "true";

  if (corsEnabled) {
    // Enhanced CORS configuration
    const allowedOrigins =
      process.env.NODE_ENV === "production"
        ? [process.env.FRONTEND_URL].filter(Boolean)
        : [
            "http://localhost:5000",
            "http://0.0.0.0:5000",
            "http://127.0.0.1:5000",
            "http://localhost:3000",
            "http://0.0.0.0:3000",
            "http://127.0.0.1:3000",
            "http://localhost:3001",
            "http://0.0.0.0:3001",
            "http://127.0.0.1:3001",
            process.env.FRONTEND_URL,
            // Allow Replit domains in development
            /\.replit\.dev$/,
            /\.replit\.com$/,
          ].filter(Boolean);

    app.enableCors({
      origin: (origin, callback) => {
        // Allow requests with no origin (like mobile apps or curl requests)
        if (!origin) return callback(null, true);

        const isAllowed = allowedOrigins.some((allowedOrigin) => {
          if (typeof allowedOrigin === "string") {
            return origin === allowedOrigin;
          }
          if (allowedOrigin instanceof RegExp) {
            return allowedOrigin.test(origin);
          }
          return false;
        });

        if (isAllowed) {
          callback(null, true);
        } else {
          console.warn(`CORS blocked origin: ${origin}`);
          callback(new Error("Not allowed by CORS"));
        }
      },
      credentials: true,
      allowedHeaders: [
        "Content-Type",
        "Authorization",
        "Accept",
        "Origin",
        "X-Requested-With",
        "Cache-Control",
      ],
      methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
      maxAge: process.env.NODE_ENV === "production" ? 86400 : 0, // 24 hours in production
    });
  } else {
    console.warn(
      "CORS is disabled. Set CORS_ENABLED=true to enable cross-origin requests."
    );
  }

  // Global exception filter for proper error handling
  app.useGlobalFilters(new GlobalExceptionFilter());

  // Enhanced global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: false, // Disable automatic type conversion to prevent UUID validation issues
      },
      disableErrorMessages: process.env.NODE_ENV === "production",
      validationError: {
        target: false,
        value: false,
      },
    })
  );

  // API prefix
  app.setGlobalPrefix("api");

  // Swagger documentation
  const config = new DocumentBuilder()
    .setTitle("Orion LMS API")
    .setDescription("The Orion Learning Management System API")
    .setVersion("1.0")
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup("api/docs", app, document);

  const port = process.env.PORT || 3001;
  await app.listen(port, "0.0.0.0");

  console.log(`🚀 Orion API running on: http://localhost:${port}/api`);
  console.log(`📚 API Documentation: http://localhost:${port}/api/docs`);
}

bootstrap();

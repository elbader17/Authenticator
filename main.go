package main

import (
	"context"
	"log"

	"os"

	"authenticator/handlers"
	"authenticator/middleware"

	"firebase.google.com/go/v4"
	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/cors"
	"github.com/joho/godotenv"
	"google.golang.org/api/option"
)

func main() {
	if err := godotenv.Load(); err != nil {
		log.Println("No .env file found")
	}

	ctx := context.Background()
	opt := option.WithCredentialsFile("serviceAccountKey.json")
	app, err := firebase.NewApp(ctx, nil, opt)
	if err != nil {
		log.Fatalf("error initializing app: %v\n", err)
	}

	authClient, err := app.Auth(ctx)
	if err != nil {
		log.Fatalf("error getting Auth client: %v\n", err)
	}

	firestoreClient, err := app.Firestore(ctx)
	if err != nil {
		log.Fatalf("error getting Firestore client: %v\n", err)
	}
	defer firestoreClient.Close()

	fiberApp := fiber.New()

	fiberApp.Use(cors.New())

	fiberApp.Static("/", "./public")

	userHandler := handlers.NewUserHandler(authClient, firestoreClient)

	api := fiberApp.Group("/api")

	api.Get("/config", func(c *fiber.Ctx) error {
		return c.JSON(fiber.Map{
			"apiKey":            os.Getenv("FIREBASE_API_KEY"),
			"authDomain":        os.Getenv("FIREBASE_AUTH_DOMAIN"),
			"projectId":         os.Getenv("FIREBASE_PROJECT_ID"),
			"storageBucket":     os.Getenv("FIREBASE_STORAGE_BUCKET"),
			"messagingSenderId": os.Getenv("FIREBASE_MESSAGING_SENDER_ID"),
			"appId":             os.Getenv("FIREBASE_APP_ID"),
			"measurementId":     os.Getenv("FIREBASE_MEASUREMENT_ID"),
		})
	})
	
	api.Use(middleware.AuthMiddleware(authClient))
	api.Post("/login", userHandler.Login)
	api.Post("/register", userHandler.Login)
	api.Get("/me", userHandler.GetMe)
	api.Get("/roles", userHandler.GetRoles)

	log.Fatal(fiberApp.Listen(":8080"))
}

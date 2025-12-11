package handlers

import (
	"context"
	"log"

	"cloud.google.com/go/firestore"
	"firebase.google.com/go/v4/auth"
	"github.com/gofiber/fiber/v2"
	"google.golang.org/api/iterator"
)

type UserHandler struct {
	AuthClient      *auth.Client
	FirestoreClient *firestore.Client
}

func NewUserHandler(auth *auth.Client, fs *firestore.Client) *UserHandler {
	return &UserHandler{
		AuthClient:      auth,
		FirestoreClient: fs,
	}
}

// Login handles user login/registration logic
// In this flow, the frontend sends the ID token. We verify it and ensure the user exists in Firestore.
func (h *UserHandler) Login(c *fiber.Ctx) error {
	// Parse optional body for role and settings (used during registration)
	type LoginRequest struct {
		Role     string                 `json:"role"`
		Settings map[string]interface{} `json:"settings"`
	}
	var req LoginRequest
	if err := c.BodyParser(&req); err != nil {
		// Ignore error, body might be empty
	}

	userToken := c.Locals("user").(*auth.Token)
	uid := userToken.UID
	
	var email string
	if e, ok := userToken.Claims["email"].(string); ok {
		email = e
	} else {
		log.Printf("Warning: No email found in token claims for UID: %s", uid)
	}

	// Check if user exists to determine if we need to set defaults
	docRef := h.FirestoreClient.Collection("users").Doc(uid)
	docSnap, err := docRef.Get(context.Background())
	
	isNewUser := false
	if err != nil {
		// Assume new if error (likely NotFound)
		isNewUser = true
	} else if !docSnap.Exists() {
		isNewUser = true
	}

	// Prepare data to update
	data := map[string]interface{}{
		"uid": uid,
	}
	if email != "" {
		data["email"] = email
	}

	if name, ok := userToken.Claims["name"].(string); ok {
		data["name"] = name
	}
	if picture, ok := userToken.Claims["picture"].(string); ok {
		data["picture"] = picture
	}

	// Apply Role and Settings only if new user
	if isNewUser {
		// 1. Handle Role
		// Default role ID is "admin"
		roleId := "admin"
		if req.Role != "" {
			roleId = req.Role
		}

		// Ensure the role document exists (idempotent check/create for 'admin')
		if roleId == "admin" {
			_, err := h.FirestoreClient.Collection("roles").Doc("admin").Set(context.Background(), map[string]interface{}{
				"name": "Admin",
			}, firestore.MergeAll)
			if err != nil {
				log.Printf("Failed to ensure admin role exists: %v", err)
			}
		}
		
		// Assign roleId to user
		data["roleId"] = roleId

		// 2. Handle Settings
		// Create a new settings document
		settingsData := map[string]interface{}{
			"test": "test", // Default per requirement
		}
		// Merge provided settings if any
		if req.Settings != nil {
			for k, v := range req.Settings {
				settingsData[k] = v
			}
		}

		// Create the settings doc
		newSettingsRef, _, err := h.FirestoreClient.Collection("settings").Add(context.Background(), settingsData)
		if err != nil {
			log.Printf("Failed to create settings doc: %v", err)
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to create settings"})
		}

		// Assign settingsId to user
		data["settingsId"] = newSettingsRef.ID
	} else {
		// Existing user:
		// If role is provided in body, we could update roleId.
		if req.Role != "" {
			data["roleId"] = req.Role
		}
	}

	log.Printf("Attempting to save user data for UID %s (New: %v): %+v", uid, isNewUser, data)

	// Just Upsert (Set with Merge) to ensure latest data
	_, err = docRef.Set(context.Background(), data, firestore.MergeAll)

	if err != nil {
		log.Printf("Failed to update user in Firestore: %v", err)
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to save user data"})
	}

	return c.JSON(fiber.Map{
		"message": "User logged in and synced",
		"uid":     uid,
		"email":   email,
		"roleId":  data["roleId"],
	})
}

// GetMe returns the current user's profile from Firestore, including resolved Role and Settings
func (h *UserHandler) GetMe(c *fiber.Ctx) error {
	userToken := c.Locals("user").(*auth.Token)
	uid := userToken.UID

	doc, err := h.FirestoreClient.Collection("users").Doc(uid).Get(context.Background())
	if err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "User not found"})
	}

	userData := doc.Data()

	// Resolve Role
	if roleId, ok := userData["roleId"].(string); ok {
		roleDoc, err := h.FirestoreClient.Collection("roles").Doc(roleId).Get(context.Background())
		if err == nil {
			roleData := roleDoc.Data()
			roleData["id"] = roleDoc.Ref.ID
			userData["role"] = roleData
		}
	}

	// Resolve Settings
	if settingsId, ok := userData["settingsId"].(string); ok {
		settingsDoc, err := h.FirestoreClient.Collection("settings").Doc(settingsId).Get(context.Background())
		if err == nil {
			settingsData := settingsDoc.Data()
			settingsData["id"] = settingsDoc.Ref.ID
			userData["settings"] = settingsData
		}
	}

	return c.JSON(userData)
}

// GetRoles returns a list of all available roles
func (h *UserHandler) GetRoles(c *fiber.Ctx) error {
	iter := h.FirestoreClient.Collection("roles").Documents(context.Background())
	var roles []map[string]interface{}
	for {
		doc, err := iter.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to fetch roles"})
		}
		data := doc.Data()
		data["id"] = doc.Ref.ID
		roles = append(roles, data)
	}
	return c.JSON(roles)
}

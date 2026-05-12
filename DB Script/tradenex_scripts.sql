-- ============================================================
-- TradeNex — Complete Database Script (Fixed & Final)
-- Run this on a FRESH database only
-- To reset: uncomment the DROP DATABASE block below
-- ============================================================

-- OPTIONAL RESET — uncomment if starting fresh
-- USE master;
-- GO
-- DROP DATABASE IF EXISTS TradeNex;
-- GO
-- DROP Database Tradenex;
-- go
CREATE DATABASE TradeNex;
GO

USE TradeNex;
GO

-- ============================================================
-- PART 1: FOUNDATION TABLES
-- ============================================================

CREATE TABLE Users (
    UserID          INT IDENTITY(1,1)   PRIMARY KEY,
    Role            NVARCHAR(20)        NOT NULL,
    Username        NVARCHAR(50)        NOT NULL,
    Email           NVARCHAR(254)       NOT NULL,
    PasswordHash    NVARCHAR(255)       NOT NULL,
    ApprovalStatus  NVARCHAR(20)        NOT NULL DEFAULT 'PendingApproval',
    RejectionReason NVARCHAR(255)       NULL,
    FullName        NVARCHAR(100)       NOT NULL,
    Phone           NVARCHAR(20)        NOT NULL,
    CompanyName     NVARCHAR(120)       NULL,
    CustomerType    NVARCHAR(30)        NULL,
    Country         NVARCHAR(50)        NULL,
    IsActive        BIT                 NOT NULL DEFAULT 1,
    LastLoginAt     DATETIME2           NULL,
    CreatedAt       DATETIME2           NOT NULL DEFAULT GETDATE(),
    UpdatedAt       DATETIME2           NULL,

    CONSTRAINT UQ_Users_Username        UNIQUE (Username),
    CONSTRAINT UQ_Users_Email           UNIQUE (Email),
    CONSTRAINT CHK_Users_Role           CHECK (Role IN ('Admin','Customer')),
    CONSTRAINT CHK_Users_ApprovalStatus CHECK (ApprovalStatus IN ('PendingApproval','Approved','Rejected')),
    CONSTRAINT CHK_Users_CustomerType   CHECK (
        CustomerType IS NULL OR
        CustomerType IN ('Contractor','ShopOwner','Installer','Other')
    )
);

CREATE INDEX IX_Users_Email          ON Users(Email);
CREATE INDEX IX_Users_ApprovalStatus ON Users(ApprovalStatus);
CREATE INDEX IX_Users_Role           ON Users(Role);
GO

-- ── Auth tables ───────────────────────────────────────────────

CREATE TABLE RefreshTokens (
    TokenID   INT IDENTITY(1,1) PRIMARY KEY,
    UserID    INT            NOT NULL,
    Token     NVARCHAR(512)  NOT NULL,
    ExpiresAt DATETIME2      NOT NULL,
    IsRevoked BIT            NOT NULL DEFAULT 0,
    CreatedAt DATETIME2      NOT NULL DEFAULT GETDATE(),

    CONSTRAINT FK_RefreshTokens_Users FOREIGN KEY (UserID)
        REFERENCES Users(UserID) ON DELETE CASCADE,
    CONSTRAINT UQ_RefreshTokens_Token UNIQUE (Token)
);

CREATE INDEX IX_RefreshTokens_UserID ON RefreshTokens(UserID);
CREATE INDEX IX_RefreshTokens_Token  ON RefreshTokens(Token);
GO

CREATE TABLE PasswordResetTokens (
    ResetTokenID INT IDENTITY(1,1) PRIMARY KEY,
    UserID       INT           NOT NULL,
    Token        NVARCHAR(255) NOT NULL,
    ExpiresAt    DATETIME2     NOT NULL,
    IsUsed       BIT           NOT NULL DEFAULT 0,
    CreatedAt    DATETIME2     NOT NULL DEFAULT GETDATE(),

    CONSTRAINT FK_PasswordResetTokens_Users FOREIGN KEY (UserID)
        REFERENCES Users(UserID) ON DELETE CASCADE,
    CONSTRAINT UQ_PasswordResetTokens_Token UNIQUE (Token)
);
GO

-- ── Categories ────────────────────────────────────────────────
-- Includes Slug, Description, IsActive from the start
-- so the backend never hits "Invalid column name" errors

CREATE TABLE Categories (
    CategoryID  INT IDENTITY(1,1) PRIMARY KEY,
    Name        NVARCHAR(80)  NOT NULL,
    Slug        NVARCHAR(100) NULL,
    Description NVARCHAR(500) NULL,
    IsActive    BIT           NOT NULL DEFAULT 1,
    CreatedAt   DATETIME2     NOT NULL DEFAULT GETDATE(),

    CONSTRAINT UQ_Categories_Name UNIQUE (Name),
    CONSTRAINT UQ_Categories_Slug UNIQUE (Slug)
);
GO

-- ── Products ──────────────────────────────────────────────────

CREATE TABLE Products (
    ProductID                INT IDENTITY(1,1) PRIMARY KEY,
    CategoryID               INT             NOT NULL,
    SKU                      NVARCHAR(50)    NOT NULL,
    Name                     NVARCHAR(120)   NOT NULL,
    Description              NVARCHAR(2000)  NULL,
    Specifications           NVARCHAR(2000)  NULL,
    BasePrice                DECIMAL(10,2)   NOT NULL,
    StockQty                 INT             NOT NULL DEFAULT 0,
    IsInStock                AS (CASE WHEN StockQty > 0
                                      THEN CAST(1 AS BIT)
                                      ELSE CAST(0 AS BIT) END),
    HasTrademarkBadge        BIT             NOT NULL DEFAULT 0,
    HasVerifiedSupplierLabel BIT             NOT NULL DEFAULT 0,
    IsActive                 BIT             NOT NULL DEFAULT 1,
    CreatedAt                DATETIME2       NOT NULL DEFAULT GETDATE(),
    UpdatedAt                DATETIME2       NULL,

    CONSTRAINT FK_Products_Categories FOREIGN KEY (CategoryID)
        REFERENCES Categories(CategoryID),
    CONSTRAINT UQ_Products_SKU        UNIQUE (SKU),
    CONSTRAINT CHK_Products_BasePrice CHECK (BasePrice >= 0),
    CONSTRAINT CHK_Products_StockQty  CHECK (StockQty  >= 0)
);

CREATE INDEX IX_Products_CategoryID ON Products(CategoryID);
CREATE INDEX IX_Products_IsActive   ON Products(IsActive);
CREATE INDEX IX_Products_Name       ON Products(Name);
GO

CREATE TABLE ProductVariants (
    VariantID         INT IDENTITY(1,1) PRIMARY KEY,
    ProductID         INT           NOT NULL,
    VariantName       NVARCHAR(60)  NOT NULL,
    VariantValue      NVARCHAR(60)  NOT NULL,
    VariantPriceDelta DECIMAL(10,2) NOT NULL DEFAULT 0,
    VariantStockQty   INT           NULL,
    IsActive          BIT           NOT NULL DEFAULT 1,
    CreatedAt         DATETIME2     NOT NULL DEFAULT GETDATE(),

    CONSTRAINT FK_ProductVariants_Products FOREIGN KEY (ProductID)
        REFERENCES Products(ProductID),
    CONSTRAINT CHK_ProductVariants_PriceDelta
        CHECK (VariantPriceDelta >= 0),
    CONSTRAINT CHK_ProductVariants_Stock
        CHECK (VariantStockQty IS NULL OR VariantStockQty >= 0),
    CONSTRAINT UQ_ProductVariants_Product
        UNIQUE (ProductID, VariantName, VariantValue)
);

CREATE INDEX IX_ProductVariants_ProductID ON ProductVariants(ProductID);
GO

CREATE TABLE ProductImages (
    ImageID   INT IDENTITY(1,1) PRIMARY KEY,
    ProductID INT           NOT NULL,
    ImageUrl  NVARCHAR(500) NOT NULL,
    AltText   NVARCHAR(200) NULL,
    IsPrimary BIT           NOT NULL DEFAULT 0,
    SortOrder INT           NOT NULL DEFAULT 0,
    CreatedAt DATETIME2     NOT NULL DEFAULT GETDATE(),

    CONSTRAINT FK_ProductImages_Products FOREIGN KEY (ProductID)
        REFERENCES Products(ProductID) ON DELETE CASCADE
);

CREATE INDEX IX_ProductImages_ProductID ON ProductImages(ProductID);
GO

-- ============================================================
-- PART 2: TRANSACTION TABLES
-- ============================================================

CREATE TABLE Carts (
    CartID    INT IDENTITY(1,1) PRIMARY KEY,
    UserID    INT          NOT NULL,
    Status    NVARCHAR(20) NOT NULL DEFAULT 'Active',
    CreatedAt DATETIME2    NOT NULL DEFAULT GETDATE(),
    UpdatedAt DATETIME2    NULL,

    CONSTRAINT FK_Carts_Users       FOREIGN KEY (UserID) REFERENCES Users(UserID),
    CONSTRAINT CHK_Carts_Status     CHECK (Status IN ('Active','Converted','Abandoned')),
    CONSTRAINT UQ_Carts_User_Status UNIQUE (UserID, Status)
);
GO

CREATE TABLE CartItems (
    CartItemID INT IDENTITY(1,1) PRIMARY KEY,
    CartID     INT       NOT NULL,
    VariantID  INT       NOT NULL,
    Quantity   INT       NOT NULL,
    BatchID    INT       NULL,  -- optional batch-specific selection
    CreatedAt  DATETIME2 NOT NULL DEFAULT GETDATE(),
    UpdatedAt  DATETIME2 NULL,

    CONSTRAINT FK_CartItems_Carts           FOREIGN KEY (CartID)
        REFERENCES Carts(CartID) ON DELETE CASCADE,
    CONSTRAINT FK_CartItems_ProductVariants FOREIGN KEY (VariantID)
        REFERENCES ProductVariants(VariantID),
    CONSTRAINT CHK_CartItems_Qty            CHECK (Quantity > 0),
    CONSTRAINT UQ_CartItems_Cart_Variant    UNIQUE (CartID, VariantID)
);
GO

CREATE TABLE Orders (
    OrderID                  INT IDENTITY(1,1) PRIMARY KEY,
    UserID                   INT            NOT NULL,
    OrderStatus              NVARCHAR(20)   NOT NULL DEFAULT 'Pending',
    PaymentStatus            NVARCHAR(10)   NOT NULL DEFAULT 'Unpaid',
    Subtotal                 DECIMAL(10,2)  NOT NULL DEFAULT 0,
    ShippingAddress          NVARCHAR(500)  NULL,
    Notes                    NVARCHAR(500)  NULL,
    CancellationType         NVARCHAR(20)   NULL,
    CancellationReason       NVARCHAR(255)  NULL,
    CancellationRequestedAt  DATETIME2      NULL,
    CancellationDecision     NVARCHAR(20)   NULL,
    CancellationReviewedAt   DATETIME2      NULL,
    OrderPlacedAt            DATETIME2      NOT NULL DEFAULT GETDATE(),
    CreatedAt                DATETIME2      NOT NULL DEFAULT GETDATE(),
    UpdatedAt                DATETIME2      NULL,

    CONSTRAINT FK_Orders_Users FOREIGN KEY (UserID) REFERENCES Users(UserID),
    CONSTRAINT CHK_Orders_OrderStatus    CHECK (OrderStatus IN (
        'Pending','Confirmed','Processed','Shipped','Delivered','Cancelled')),
    CONSTRAINT CHK_Orders_PaymentStatus  CHECK (PaymentStatus IN ('Unpaid','Paid')),
    CONSTRAINT CHK_Orders_Subtotal       CHECK (Subtotal >= 0),
    CONSTRAINT CHK_Orders_CancellationType
        CHECK (CancellationType IS NULL OR CancellationType IN ('Auto','Request')),
    CONSTRAINT CHK_Orders_CancellationDecision
        CHECK (CancellationDecision IS NULL OR CancellationDecision IN ('Approved','Rejected')),
    CONSTRAINT CHK_Orders_CancellationRequested CHECK (
        (CancellationType = 'Request' AND CancellationRequestedAt IS NOT NULL)
        OR CancellationType IS NULL
        OR CancellationType = 'Auto'
    )
);

CREATE INDEX IX_Orders_UserID      ON Orders(UserID);
CREATE INDEX IX_Orders_OrderStatus ON Orders(OrderStatus);
CREATE INDEX IX_Orders_CreatedAt   ON Orders(CreatedAt DESC);
GO

CREATE TABLE OrderItems (
    OrderItemID INT IDENTITY(1,1) PRIMARY KEY,
    OrderID     INT            NOT NULL,
    VariantID   INT            NOT NULL,
    Quantity    INT            NOT NULL,
    UnitPrice   DECIMAL(10,2)  NOT NULL,
    LineTotal   AS (CAST(Quantity AS DECIMAL(10,2)) * UnitPrice),
    BatchID     INT            NULL,  -- batch traceability
    CreatedAt   DATETIME2      NOT NULL DEFAULT GETDATE(),

    CONSTRAINT FK_OrderItems_Orders          FOREIGN KEY (OrderID)
        REFERENCES Orders(OrderID) ON DELETE CASCADE,
    CONSTRAINT FK_OrderItems_ProductVariants FOREIGN KEY (VariantID)
        REFERENCES ProductVariants(VariantID),
    CONSTRAINT CHK_OrderItems_Qty            CHECK (Quantity > 0),
    CONSTRAINT CHK_OrderItems_UnitPrice      CHECK (UnitPrice >= 0),
    CONSTRAINT UQ_OrderItems_Order_Variant   UNIQUE (OrderID, VariantID)
);

CREATE INDEX IX_OrderItems_OrderID ON OrderItems(OrderID);
GO

CREATE TABLE OrderStatusHistory (
    OrderStatusHistoryID INT IDENTITY(1,1) PRIMARY KEY,
    OrderID              INT           NOT NULL,
    Status               NVARCHAR(20)  NOT NULL,
    ChangedByAdminUserID INT           NULL,
    Notes                NVARCHAR(255) NULL,
    ChangedAt            DATETIME2     NOT NULL DEFAULT GETDATE(),

    CONSTRAINT FK_OrderStatusHistory_Orders    FOREIGN KEY (OrderID)
        REFERENCES Orders(OrderID),
    CONSTRAINT FK_OrderStatusHistory_AdminUser FOREIGN KEY (ChangedByAdminUserID)
        REFERENCES Users(UserID),
    CONSTRAINT CHK_OrderStatusHistory_Status   CHECK (Status IN (
        'Pending','Confirmed','Processed','Shipped','Delivered','Cancelled'))
);

CREATE INDEX IX_OrderStatusHistory_OrderID ON OrderStatusHistory(OrderID);
GO

CREATE TABLE Quotes (
    QuoteID          INT IDENTITY(1,1) PRIMARY KEY,
    UserID           INT            NOT NULL,
    Status           NVARCHAR(20)   NOT NULL DEFAULT 'Pending',
    CustomerNotes    NVARCHAR(1000) NULL,
    TargetPrice      DECIMAL(10,2)  NULL,
    AdminQuotedTotal DECIMAL(10,2)  NULL,
    AdminNotes       NVARCHAR(1000) NULL,
    RespondedAt      DATETIME2      NULL,
    ConvertedOrderID INT            NULL,
    CreatedAt        DATETIME2      NOT NULL DEFAULT GETDATE(),
    UpdatedAt        DATETIME2      NULL,

    CONSTRAINT FK_Quotes_Users  FOREIGN KEY (UserID)
        REFERENCES Users(UserID),
    CONSTRAINT FK_Quotes_Orders FOREIGN KEY (ConvertedOrderID)
        REFERENCES Orders(OrderID),
    CONSTRAINT CHK_Quotes_Status CHECK (Status IN (
        'Pending','Responded','Accepted','Rejected')),
    CONSTRAINT CHK_Quotes_TargetPrice
        CHECK (TargetPrice IS NULL OR TargetPrice >= 0),
    CONSTRAINT CHK_Quotes_AdminQuotedTotal
        CHECK (AdminQuotedTotal IS NULL OR AdminQuotedTotal >= 0),
    CONSTRAINT CHK_Quotes_ConvertedOrder
        CHECK (NOT (Status = 'Accepted' AND ConvertedOrderID IS NULL))
);

CREATE INDEX IX_Quotes_UserID ON Quotes(UserID);
CREATE INDEX IX_Quotes_Status ON Quotes(Status);
GO

CREATE TABLE QuoteItems (
    QuoteItemID        INT IDENTITY(1,1) PRIMARY KEY,
    QuoteID            INT           NOT NULL,
    VariantID          INT           NOT NULL,
    Quantity           INT           NOT NULL,
    RequestedUnitPrice DECIMAL(10,2) NULL,
    CreatedAt          DATETIME2     NOT NULL DEFAULT GETDATE(),

    CONSTRAINT FK_QuoteItems_Quotes          FOREIGN KEY (QuoteID)
        REFERENCES Quotes(QuoteID) ON DELETE CASCADE,
    CONSTRAINT FK_QuoteItems_ProductVariants FOREIGN KEY (VariantID)
        REFERENCES ProductVariants(VariantID),
    CONSTRAINT CHK_QuoteItems_Qty   CHECK (Quantity > 0),
    CONSTRAINT CHK_QuoteItems_Price
        CHECK (RequestedUnitPrice IS NULL OR RequestedUnitPrice >= 0),
    CONSTRAINT UQ_QuoteItems_Quote_Variant UNIQUE (QuoteID, VariantID)
);
GO

CREATE TABLE Reviews (
    ReviewID   INT IDENTITY(1,1) PRIMARY KEY,
    UserID     INT            NOT NULL,
    ProductID  INT            NOT NULL,
    Rating     TINYINT        NOT NULL,
    ReviewText NVARCHAR(2000) NULL,
    IsApproved BIT            NOT NULL DEFAULT 0,
    ApprovedAt DATETIME2      NULL,
    ApprovedBy INT            NULL,
    CreatedAt  DATETIME2      NOT NULL DEFAULT GETDATE(),

    CONSTRAINT FK_Reviews_Users    FOREIGN KEY (UserID)     REFERENCES Users(UserID),
    CONSTRAINT FK_Reviews_Products FOREIGN KEY (ProductID)  REFERENCES Products(ProductID),
    CONSTRAINT FK_Reviews_Approver FOREIGN KEY (ApprovedBy) REFERENCES Users(UserID),
    CONSTRAINT CHK_Reviews_Rating  CHECK (Rating BETWEEN 1 AND 5),
    CONSTRAINT UQ_Reviews_User_Product UNIQUE (UserID, ProductID)
);

CREATE INDEX IX_Reviews_ProductID  ON Reviews(ProductID);
CREATE INDEX IX_Reviews_IsApproved ON Reviews(IsApproved);
GO

CREATE TABLE CustomerQueries (
    QueryID   INT IDENTITY(1,1) PRIMARY KEY,
    UserID    INT            NOT NULL,
    ProductID INT            NULL,
    Question  NVARCHAR(2000) NOT NULL,
    Status    NVARCHAR(20)   NOT NULL DEFAULT 'Open',
    CreatedAt DATETIME2      NOT NULL DEFAULT GETDATE(),

    CONSTRAINT FK_CustomerQueries_Users    FOREIGN KEY (UserID)
        REFERENCES Users(UserID),
    CONSTRAINT FK_CustomerQueries_Products FOREIGN KEY (ProductID)
        REFERENCES Products(ProductID),
    CONSTRAINT CHK_CustomerQueries_Status  CHECK (Status IN ('Open','Answered','Closed'))
);

CREATE INDEX IX_CustomerQueries_ProductID ON CustomerQueries(ProductID);
CREATE INDEX IX_CustomerQueries_Status    ON CustomerQueries(Status);
GO

CREATE TABLE QueryResponses (
    ResponseID   INT IDENTITY(1,1) PRIMARY KEY,
    QueryID      INT            NOT NULL,
    AdminUserID  INT            NOT NULL,
    ResponseText NVARCHAR(2000) NOT NULL,
    CreatedAt    DATETIME2      NOT NULL DEFAULT GETDATE(),

    CONSTRAINT FK_QueryResponses_Queries   FOREIGN KEY (QueryID)
        REFERENCES CustomerQueries(QueryID),
    CONSTRAINT FK_QueryResponses_AdminUser FOREIGN KEY (AdminUserID)
        REFERENCES Users(UserID),
    CONSTRAINT UQ_QueryResponses_Query UNIQUE (QueryID)
);
GO

CREATE TABLE DailySalesSnapshot (
    SnapshotID   INT IDENTITY(1,1) PRIMARY KEY,
    SnapshotDate DATE          NOT NULL,
    TotalOrders  INT           NOT NULL DEFAULT 0,
    TotalRevenue DECIMAL(12,2) NOT NULL DEFAULT 0,
    NewUsers     INT           NOT NULL DEFAULT 0,
    CreatedAt    DATETIME2     NOT NULL DEFAULT GETDATE(),

    CONSTRAINT UQ_DailySalesSnapshot_Date UNIQUE (SnapshotDate)
);
GO

-- ============================================================
-- PART 3: BATCH TRACEABILITY TABLES
-- ============================================================

CREATE TABLE Product_Batches (
    BatchID           INT IDENTITY(1,1) PRIMARY KEY,
    ProductID         INT             NOT NULL,
    ProductionDate    DATE            NOT NULL,
    ExpiryDate        DATE            NULL,
    BatchCode         NVARCHAR(50)    NOT NULL,
    SupplierBatchRef  NVARCHAR(100)   NULL,
    QuantityProduced  INT             NOT NULL,
    QuantityAvailable INT             NOT NULL,
    IsAvailable       AS (CASE WHEN QuantityAvailable > 0
                               THEN CAST(1 AS BIT)
                               ELSE CAST(0 AS BIT) END),

    -- Grout colour attributes
    PigmentHexCode    CHAR(6)         NULL
        CONSTRAINT CHK_Batches_HexFormat
            CHECK (PigmentHexCode IS NULL
                OR PigmentHexCode NOT LIKE '%[^0-9A-Fa-f]%'),

    -- Computed RGB channels — PERSISTED for indexing performance
    ColorR AS (
        CASE WHEN PigmentHexCode IS NOT NULL
             THEN CAST(CONVERT(INT,
                    CONVERT(VARBINARY, SUBSTRING(UPPER(PigmentHexCode),1,2), 2)
                  ) AS TINYINT)
             ELSE NULL END
    ) PERSISTED,

    ColorG AS (
        CASE WHEN PigmentHexCode IS NOT NULL
             THEN CAST(CONVERT(INT,
                    CONVERT(VARBINARY, SUBSTRING(UPPER(PigmentHexCode),3,2), 2)
                  ) AS TINYINT)
             ELSE NULL END
    ) PERSISTED,

    ColorB AS (
        CASE WHEN PigmentHexCode IS NOT NULL
             THEN CAST(CONVERT(INT,
                    CONVERT(VARBINARY, SUBSTRING(UPPER(PigmentHexCode),5,2), 2)
                  ) AS TINYINT)
             ELSE NULL END
    ) PERSISTED,

    -- Structural attributes
    TensileStrengthPSI DECIMAL(10,2)  NULL,
    ViscosityIndex     DECIMAL(8,3)   NULL,

    -- Audit
    CreatedAt          DATETIME2      NOT NULL DEFAULT GETDATE(),
    UpdatedAt          DATETIME2      NULL,
    CreatedBy          INT            NULL,

    CONSTRAINT FK_Batches_Products  FOREIGN KEY (ProductID)
        REFERENCES Products(ProductID),
    CONSTRAINT FK_Batches_CreatedBy FOREIGN KEY (CreatedBy)
        REFERENCES Users(UserID),
    CONSTRAINT UQ_Batches_Code      UNIQUE (BatchCode),
    CONSTRAINT CHK_Batches_Qty
        CHECK (QuantityAvailable >= 0 AND QuantityProduced > 0),
    CONSTRAINT CHK_Batches_Expiry
        CHECK (ExpiryDate IS NULL OR ExpiryDate > ProductionDate),
    CONSTRAINT CHK_Batches_Tensile
        CHECK (TensileStrengthPSI IS NULL OR TensileStrengthPSI > 0),
    CONSTRAINT CHK_Batches_Viscosity
        CHECK (ViscosityIndex IS NULL OR ViscosityIndex > 0)
);

CREATE INDEX IX_Batches_ProductID ON Product_Batches(ProductID)
    INCLUDE (BatchID, QuantityAvailable, PigmentHexCode,
             TensileStrengthPSI, ViscosityIndex, ProductionDate);

CREATE INDEX IX_Batches_RGB ON Product_Batches(ProductID, ColorR, ColorG, ColorB)
    WHERE PigmentHexCode IS NOT NULL;

CREATE INDEX IX_Batches_Tensile ON Product_Batches(ProductID, TensileStrengthPSI)
    WHERE TensileStrengthPSI IS NOT NULL;

CREATE INDEX IX_Batches_Available ON Product_Batches(ProductID, QuantityAvailable)
    WHERE QuantityAvailable > 0;
GO

-- Add BatchID FK to OrderItems (table already created above with BatchID column)
ALTER TABLE OrderItems
    ADD CONSTRAINT FK_OrderItems_Batches
        FOREIGN KEY (BatchID) REFERENCES Product_Batches(BatchID);

CREATE INDEX IX_OrderItems_BatchID ON OrderItems(BatchID)
    WHERE BatchID IS NOT NULL;

-- Add BatchID FK to CartItems
ALTER TABLE CartItems
    ADD CONSTRAINT FK_CartItems_Batches
        FOREIGN KEY (BatchID) REFERENCES Product_Batches(BatchID);
GO

CREATE TABLE Project_Batch_Registry (
    RegistryID   INT IDENTITY(1,1) PRIMARY KEY,
    UserID       INT            NOT NULL,
    ProjectName  NVARCHAR(200)  NOT NULL,
    ProjectRef   NVARCHAR(100)  NULL,
    OrderID      INT            NOT NULL,
    OrderItemID  INT            NOT NULL,
    BatchID      INT            NOT NULL,
    ProductID    INT            NOT NULL,
    QuantityUsed INT            NOT NULL,
    UsedAt       DATETIME2      NOT NULL DEFAULT GETDATE(),
    Notes        NVARCHAR(500)  NULL,

    CONSTRAINT FK_Registry_Users    FOREIGN KEY (UserID)      REFERENCES Users(UserID),
    CONSTRAINT FK_Registry_Orders   FOREIGN KEY (OrderID)     REFERENCES Orders(OrderID),
    CONSTRAINT FK_Registry_Items    FOREIGN KEY (OrderItemID) REFERENCES OrderItems(OrderItemID),
    CONSTRAINT FK_Registry_Batches  FOREIGN KEY (BatchID)     REFERENCES Product_Batches(BatchID),
    CONSTRAINT FK_Registry_Products FOREIGN KEY (ProductID)   REFERENCES Products(ProductID),
    CONSTRAINT CHK_Registry_Qty     CHECK (QuantityUsed > 0)
);

CREATE INDEX IX_Registry_UserProject ON Project_Batch_Registry(UserID, ProjectName)
    INCLUDE (BatchID, ProductID, QuantityUsed);

CREATE INDEX IX_Registry_BatchID ON Project_Batch_Registry(BatchID);
GO

CREATE TABLE Batch_Similarity_Cache (
    CacheID         INT IDENTITY(1,1) PRIMARY KEY,
    BatchID_A       INT           NOT NULL,
    BatchID_B       INT           NOT NULL,
    SimilarityScore DECIMAL(5,2)  NOT NULL,
    SimilarityType  NVARCHAR(20)  NOT NULL,
    ComputedAt      DATETIME2     NOT NULL DEFAULT GETDATE(),
    ExpiresAt       DATETIME2     NOT NULL DEFAULT DATEADD(HOUR,24,GETDATE()),

    CONSTRAINT FK_Cache_BatchA  FOREIGN KEY (BatchID_A)
        REFERENCES Product_Batches(BatchID),
    CONSTRAINT FK_Cache_BatchB  FOREIGN KEY (BatchID_B)
        REFERENCES Product_Batches(BatchID),
    CONSTRAINT UQ_Cache_Pair    UNIQUE (BatchID_A, BatchID_B, SimilarityType),
    CONSTRAINT CHK_Cache_Score  CHECK (SimilarityScore BETWEEN 0 AND 100),
    CONSTRAINT CHK_Cache_Order  CHECK (BatchID_A < BatchID_B)
);

CREATE INDEX IX_Cache_BatchA_Score
    ON Batch_Similarity_Cache(BatchID_A, SimilarityScore DESC)
    WHERE SimilarityScore >= 95;
GO

-- ============================================================
-- PART 4: SEED DATA
-- ============================================================

-- Users (passwords are placeholders — run generate-hashes.js after)
INSERT INTO Users (Role, Username, Email, PasswordHash, ApprovalStatus,
                   FullName, Phone, CustomerType, CompanyName, Country, IsActive)
VALUES
('Admin',    'admin1',          'admin@mzpeckers.com',       '$2b$12$PLACEHOLDER', 'Approved',
 'System Admin',  '0300-0000001', NULL,         'MZ Peckers',        'Pakistan', 1),
('Customer', 'ali_contractor',  'ali.contractor@gmail.com',  '$2b$12$PLACEHOLDER', 'Approved',
 'Ali Raza',      '0300-0000002', 'Contractor', 'Raza Builders',     'Pakistan', 1),
('Customer', 'sara_tileshop',   'sara.tileshop@gmail.com',   '$2b$12$PLACEHOLDER', 'Approved',
 'Sara Khan',     '0300-0000003', 'ShopOwner',  'Khan Tiles Center', 'Pakistan', 1),
('Customer', 'usman_installer', 'usman.installer@gmail.com', '$2b$12$PLACEHOLDER', 'Approved',
 'Usman Ahmed',   '0300-0000004', 'Installer',  NULL,                'Pakistan', 1),
('Customer', 'fatima_pending',  'fatima.pending@gmail.com',  '$2b$12$PLACEHOLDER', 'PendingApproval',
 'Fatima Noor',   '0300-0000005', 'Contractor', 'Noor Construction', 'Pakistan', 1);

-- Categories — all columns present from the start
INSERT INTO Categories (Name, Slug, Description, IsActive)
VALUES
('Tile Leveling',       'tile-leveling',  'Clips, wedges and tools for perfect tile leveling', 1),
('Tile Grout',          'tile-grout',     'Polymer-modified grout for all tile types',          1),
('Tile Adhesive',       'tile-adhesive',  'High-strength adhesives for tile installation',      1),
('Tile Tools',          'tile-tools',     'Professional tools for tile installation work',      1),
('Epoxy Grout',         'epoxy-grout',    'Chemical-resistant epoxy grout for wet areas',       1),
('Waterproofing',       'waterproofing',  'Waterproofing membranes and sealants',               1),
('Tile Spacers',        'tile-spacers',   'Plastic spacers for uniform joint width',            1),
('Surface Preparation', 'surface-prep',   'Primers and surface preparation products',           1),
('Uncategorized',       'uncategorized',  'Products without a specific category',               1);

-- Products
INSERT INTO Products (CategoryID, SKU, Name, Description, Specifications,
                      BasePrice, StockQty, HasTrademarkBadge, HasVerifiedSupplierLabel, IsActive)
VALUES
(1, 'TL-CLIP-BOX',   'Tile Leveling Clips (200 pcs box)',
 'Professional-grade tile leveling clips for even surface installation.',
 'Material: ABS Plastic | Pack: 200pcs | Compatible: 1.5-3mm joints',
 1200.00, 200, 1, 1, 1),

(1, 'TL-WEDGE-BOX',  'Tile Leveling Wedges (200 pcs box)',
 'Reusable wedges for use with leveling clips.',
 'Material: Polypropylene | Pack: 200pcs | Reusable',
 900.00, 300, 1, 1, 1),

(1, 'TL-SCRAPER-01', 'Tile Scraper Tool',
 'Heavy-duty scraper for removing excess adhesive.',
 'Blade: 100mm | Handle: Ergonomic rubber | Steel blade',
 2500.00, 40, 1, 1, 1),

(2, 'GRT-5KG',       'Tile Grout (5kg)',
 'Premium polymer-modified grout for all tile types.',
 'Weight: 5kg | Setting: 24hrs | Water-resistant | Multi-colour',
 700.00, 150, 1, 1, 1);

-- Product Variants
INSERT INTO ProductVariants (ProductID, VariantName, VariantValue, VariantPriceDelta, VariantStockQty)
VALUES
(1, 'GroutWidth', '1.5 mm', 0.00, 50),
(1, 'GroutWidth', '2.0 mm', 0.00, 60),
(1, 'GroutWidth', '2.5 mm', 0.00, 45),
(1, 'GroutWidth', '3.0 mm', 0.00, 40),
(4, 'Colour',     'White',       0.00, 35),
(4, 'Colour',     'Light Grey',  0.00, 30),
(4, 'Colour',     'Dark Grey',   0.00, 25),
(4, 'Colour',     'Beige',       0.00, 20);

-- Product Images
INSERT INTO ProductImages (ProductID, ImageUrl, IsPrimary, SortOrder)
VALUES
(1, 'https://example.com/clips-primary.jpg',   1, 0),
(1, 'https://example.com/clips-detail.jpg',    0, 1),
(2, 'https://example.com/wedges-primary.jpg',  1, 0),
(3, 'https://example.com/scraper-primary.jpg', 1, 0),
(4, 'https://example.com/grout-primary.jpg',   1, 0),
(4, 'https://example.com/grout-colours.jpg',   0, 1);

-- Carts
INSERT INTO Carts (UserID, Status) VALUES (2, 'Active'), (3, 'Active');

INSERT INTO CartItems (CartID, VariantID, Quantity)
VALUES (1, 2, 5), (1, 3, 3), (2, 5, 6);

-- Orders
INSERT INTO Orders (UserID, OrderStatus, PaymentStatus, Subtotal, ShippingAddress)
VALUES
(2, 'Pending', 'Unpaid', 15500.00, '14-B Gulberg III, Lahore, Pakistan'),
(3, 'Shipped',  'Paid',   5600.00, '22-C DHA Phase 5, Lahore, Pakistan');

INSERT INTO OrderItems (OrderID, VariantID, Quantity, UnitPrice)
VALUES (1, 4, 10, 1200.00), (1, 5, 5, 700.00), (2, 6, 8, 700.00);

INSERT INTO OrderStatusHistory (OrderID, Status, ChangedByAdminUserID, Notes)
VALUES
(1, 'Pending',   1, 'Order received'),
(2, 'Confirmed', 1, 'Payment verified'),
(2, 'Shipped',   1, 'Dispatched via TCS, tracking: TCS123456');

-- Quotes
INSERT INTO Quotes (UserID, Status, CustomerNotes, TargetPrice)
VALUES (4, 'Pending', 'Need bulk pricing for upcoming construction site.', 55000.00);

INSERT INTO Quotes (UserID, Status, CustomerNotes, AdminQuotedTotal, AdminNotes, RespondedAt)
VALUES (2, 'Responded', 'Need 200 pcs grout – can we get a discount?',
        16500.00, '5% bulk discount applied', GETDATE());

INSERT INTO QuoteItems (QuoteID, VariantID, Quantity, RequestedUnitPrice)
VALUES (1, 1, 15, 1000.00), (1, 7, 12, 600.00), (2, 8, 10, 600.00);

-- Reviews
INSERT INTO Reviews (UserID, ProductID, Rating, ReviewText, IsApproved)
VALUES
(3, 4, 5, 'Excellent grout! Consistent colour and easy to apply.', 1),
(2, 4, 4, 'Good quality grout for large floor tiles.', 0);

-- Customer Queries
INSERT INTO CustomerQueries (UserID, ProductID, Question, Status)
VALUES
(2, NULL, 'Do you deliver to Lahore construction sites? Minimum order for delivery?', 'Answered'),
(4, 1,    'Are the 2mm clips suitable for large format tiles (60x120cm)?', 'Open');

INSERT INTO QueryResponses (QueryID, AdminUserID, ResponseText)
VALUES (1, 1, 'Yes, delivery available to all Lahore locations. Minimum PKR 5,000 for free delivery.');

-- Batch seed data
INSERT INTO Product_Batches
    (ProductID, ProductionDate, BatchCode, QuantityProduced,
     QuantityAvailable, PigmentHexCode, TensileStrengthPSI, ViscosityIndex, CreatedBy)
VALUES
(4, '2024-01-15', 'GRT-2024-001', 500, 120, 'F5F5F0', NULL, 45.250, 1),
(4, '2024-03-20', 'GRT-2024-002', 500, 200, 'F5F4EE', NULL, 44.800, 1),
(4, '2024-06-10', 'GRT-2024-003', 600, 350, 'E8E8E2', NULL, 46.100, 1),
(4, '2024-09-01', 'GRT-2024-004', 600,  80, 'B0B0A8', NULL, 45.900, 1),
(4, '2024-11-15', 'GRT-2024-005', 400,   0, 'F5F5F0', NULL, 45.200, 1),
(1, '2024-02-01', 'CLIP-2024-001', 1000, 200, NULL, 1250.00, NULL, 1),
(1, '2024-05-15', 'CLIP-2024-002', 1000, 150, NULL, 1287.50, NULL, 1),
(1, '2024-08-20', 'CLIP-2024-003', 1000,   0, NULL, 1198.00, NULL, 1),
(1, '2024-10-01', 'CLIP-2024-004',  800, 400, NULL, 1245.00, NULL, 1);

GO

-- ============================================================
-- PART 5: STORED PROCEDURES
-- ============================================================

CREATE OR ALTER PROCEDURE usp_CalculateBatchSimilarity
    @BatchID_A       INT,
    @BatchID_B       INT,
    @SimilarityScore DECIMAL(5,2) OUTPUT,
    @SimilarityType  NVARCHAR(20) OUTPUT
AS
BEGIN
    SET NOCOUNT ON;

    -- Always store lower ID first (matches cache unique constraint)
    IF @BatchID_A > @BatchID_B
    BEGIN
        DECLARE @Swap INT = @BatchID_A;
        SET @BatchID_A = @BatchID_B;
        SET @BatchID_B = @Swap;
    END

    DECLARE
        @A_R            TINYINT,
        @A_G            TINYINT,
        @A_B            TINYINT,
        @A_Tensile      DECIMAL(10,2),
        @A_Viscosity    DECIMAL(8,3),
        @B_R            TINYINT,
        @B_G            TINYINT,
        @B_B            TINYINT,
        @B_Tensile      DECIMAL(10,2),
        @B_Viscosity    DECIMAL(8,3),
        @ColorScore     DECIMAL(7,4) = NULL,
        @TensileScore   DECIMAL(7,4) = NULL,
        @ViscosityScore DECIMAL(7,4) = NULL,
        @EuclideanDist  FLOAT        = NULL,
        @MaxRGBDistance FLOAT        = 441.6729559;

    SELECT
        @A_R = a.ColorR, @A_G = a.ColorG, @A_B = a.ColorB,
        @A_Tensile = a.TensileStrengthPSI, @A_Viscosity = a.ViscosityIndex,
        @B_R = b.ColorR, @B_G = b.ColorG, @B_B = b.ColorB,
        @B_Tensile = b.TensileStrengthPSI, @B_Viscosity = b.ViscosityIndex
    FROM Product_Batches a
    JOIN Product_Batches b ON b.BatchID = @BatchID_B
    WHERE a.BatchID = @BatchID_A;

    IF @@ROWCOUNT = 0
    BEGIN
        SET @SimilarityScore = 0;
        SET @SimilarityType  = 'Error';
        RETURN;
    END

    -- Color: Euclidean distance in RGB space
    IF @A_R IS NOT NULL AND @B_R IS NOT NULL
    BEGIN
        SET @EuclideanDist = SQRT(
            POWER(CAST(@A_R AS FLOAT) - CAST(@B_R AS FLOAT), 2) +
            POWER(CAST(@A_G AS FLOAT) - CAST(@B_G AS FLOAT), 2) +
            POWER(CAST(@A_B AS FLOAT) - CAST(@B_B AS FLOAT), 2)
        );
        SET @ColorScore = (1.0 - (@EuclideanDist / @MaxRGBDistance)) * 100.0;
    END

    -- Tensile: ±5% tolerance
    IF @A_Tensile IS NOT NULL AND @B_Tensile IS NOT NULL
    BEGIN
        DECLARE
            @TensileDelta    DECIMAL(10,4),
            @TensileBaseline DECIMAL(10,4),
            @Tolerance       DECIMAL(5,4) = 0.05;

        SET @TensileBaseline = (@A_Tensile + @B_Tensile) / 2.0;
        SET @TensileDelta    = ABS(@A_Tensile - @B_Tensile);

        IF @TensileDelta <= (@Tolerance * @TensileBaseline)
            SET @TensileScore = (1.0 - (@TensileDelta / (@Tolerance * @TensileBaseline))) * 100.0;
        ELSE
            SET @TensileScore = 0.0;
    END

    -- Viscosity: ±10% tolerance
    IF @A_Viscosity IS NOT NULL AND @B_Viscosity IS NOT NULL
    BEGIN
        DECLARE
            @ViscDelta    DECIMAL(10,4),
            @ViscBaseline DECIMAL(10,4);

        SET @ViscBaseline = (@A_Viscosity + @B_Viscosity) / 2.0;
        SET @ViscDelta    = ABS(@A_Viscosity - @B_Viscosity);

        IF @ViscDelta <= (0.10 * @ViscBaseline)
            SET @ViscosityScore = (1.0 - (@ViscDelta / (0.10 * @ViscBaseline))) * 100.0;
        ELSE
            SET @ViscosityScore = 0.0;
    END

    -- Combine scores
    IF @ColorScore IS NOT NULL AND @TensileScore IS NOT NULL
    BEGIN
        SET @SimilarityScore = CAST(
            CASE WHEN @ViscosityScore IS NOT NULL
                 THEN (@ColorScore * 0.50) + (@TensileScore * 0.35) + (@ViscosityScore * 0.15)
                 ELSE (@ColorScore * 0.60) + (@TensileScore * 0.40)
            END AS DECIMAL(5,2));
        SET @SimilarityType = 'Combined';
    END
    ELSE IF @ColorScore IS NOT NULL
    BEGIN
        SET @SimilarityScore = CAST(
            CASE WHEN @ViscosityScore IS NOT NULL
                 THEN (@ColorScore * 0.70) + (@ViscosityScore * 0.30)
                 ELSE @ColorScore
            END AS DECIMAL(5,2));
        SET @SimilarityType = 'Color';
    END
    ELSE IF @TensileScore IS NOT NULL
    BEGIN
        SET @SimilarityScore = CAST(
            CASE WHEN @ViscosityScore IS NOT NULL
                 THEN (@TensileScore * 0.80) + (@ViscosityScore * 0.20)
                 ELSE @TensileScore
            END AS DECIMAL(5,2));
        SET @SimilarityType = 'Tensile';
    END
    ELSE
    BEGIN
        SET @SimilarityScore = 0.0;
        SET @SimilarityType  = 'Incomparable';
    END

    -- Clamp to [0, 100]
    SET @SimilarityScore = CASE
        WHEN @SimilarityScore > 100 THEN 100.00
        WHEN @SimilarityScore < 0   THEN   0.00
        ELSE @SimilarityScore
    END;

    -- Write to cache
    MERGE Batch_Similarity_Cache AS target
    USING (SELECT @BatchID_A AS A, @BatchID_B AS B, @SimilarityType AS T) AS src
        ON target.BatchID_A = src.A
       AND target.BatchID_B = src.B
       AND target.SimilarityType = src.T
    WHEN MATCHED THEN
        UPDATE SET
            SimilarityScore = @SimilarityScore,
            ComputedAt      = GETDATE(),
            ExpiresAt       = DATEADD(HOUR, 24, GETDATE())
    WHEN NOT MATCHED THEN
        INSERT (BatchID_A, BatchID_B, SimilarityScore, SimilarityType, ExpiresAt)
        VALUES (@BatchID_A, @BatchID_B, @SimilarityScore,
                @SimilarityType, DATEADD(HOUR, 24, GETDATE()));
END;
GO

CREATE OR ALTER PROCEDURE usp_FindSimilarBatches
    @SourceBatchID      INT,
    @MinSimilarityScore DECIMAL(5,2) = 95.0,
    @MaxResults         INT          = 5
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @ProductID INT;
    SELECT @ProductID = ProductID
    FROM Product_Batches
    WHERE BatchID = @SourceBatchID;

    IF @ProductID IS NULL
    BEGIN
        SELECT 'Source batch not found' AS Error;
        RETURN;
    END

    -- Result set 1: exact match
    SELECT TOP 1
        pb.BatchID, pb.BatchCode, pb.PigmentHexCode,
        pb.TensileStrengthPSI, pb.ViscosityIndex,
        pb.QuantityAvailable, pb.ProductionDate,
        100.00       AS SimilarityScore,
        'ExactMatch' AS MatchType,
        0            AS IsAlternative
    FROM Product_Batches pb
    WHERE pb.BatchID             = @SourceBatchID
      AND pb.QuantityAvailable   > 0
      AND (pb.ExpiryDate IS NULL OR pb.ExpiryDate > GETDATE());

    -- Build candidates
    DROP TABLE IF EXISTS #Candidates;
    CREATE TABLE #Candidates (
        BatchID         INT PRIMARY KEY,
        SimilarityScore DECIMAL(5,2) NULL,
        SimilarityType  NVARCHAR(20) NULL,
        FromCache       BIT          DEFAULT 0
    );

    INSERT INTO #Candidates (BatchID)
    SELECT pb.BatchID
    FROM Product_Batches pb
    WHERE pb.ProductID          = @ProductID
      AND pb.BatchID           != @SourceBatchID
      AND pb.QuantityAvailable  > 0
      AND (pb.ExpiryDate IS NULL OR pb.ExpiryDate > GETDATE());

    -- Populate from cache
    UPDATE c
    SET c.SimilarityScore = cache.SimilarityScore,
        c.SimilarityType  = cache.SimilarityType,
        c.FromCache       = 1
    FROM #Candidates c
    JOIN Batch_Similarity_Cache cache
        ON  ((cache.BatchID_A = @SourceBatchID AND cache.BatchID_B = c.BatchID)
          OR (cache.BatchID_B = @SourceBatchID AND cache.BatchID_A = c.BatchID))
        AND cache.ExpiresAt > GETDATE();

    -- Compute cache misses
    DECLARE @CandidateID INT, @Score DECIMAL(5,2), @Type NVARCHAR(20);

    DECLARE cur CURSOR LOCAL FAST_FORWARD FOR
        SELECT BatchID FROM #Candidates WHERE SimilarityScore IS NULL;

    OPEN cur;
    FETCH NEXT FROM cur INTO @CandidateID;
    WHILE @@FETCH_STATUS = 0
    BEGIN
        EXEC usp_CalculateBatchSimilarity
            @BatchID_A       = @SourceBatchID,
            @BatchID_B       = @CandidateID,
            @SimilarityScore = @Score OUTPUT,
            @SimilarityType  = @Type  OUTPUT;

        UPDATE #Candidates
        SET SimilarityScore = @Score, SimilarityType = @Type
        WHERE BatchID = @CandidateID;

        FETCH NEXT FROM cur INTO @CandidateID;
    END
    CLOSE cur;
    DEALLOCATE cur;

    -- Result set 2: alternatives above threshold
    SELECT TOP (@MaxResults)
        pb.BatchID, pb.BatchCode, pb.ProductionDate,
        pb.PigmentHexCode, pb.ColorR, pb.ColorG, pb.ColorB,
        pb.TensileStrengthPSI, pb.ViscosityIndex, pb.QuantityAvailable,
        c.SimilarityScore, c.SimilarityType, c.FromCache,
        p.Name     AS ProductName,
        p.BasePrice AS UnitPrice,
        CASE
            WHEN c.SimilarityScore = 100 THEN 'Perfect Match'
            WHEN c.SimilarityScore >= 99 THEN 'Excellent Match'
            WHEN c.SimilarityScore >= 97 THEN 'Very Good Match'
            WHEN c.SimilarityScore >= 95 THEN 'Good Match'
            ELSE 'Below Threshold'
        END AS MatchLabel,
        1 AS IsAlternative
    FROM #Candidates c
    JOIN Product_Batches pb ON pb.BatchID   = c.BatchID
    JOIN Products p         ON p.ProductID  = pb.ProductID
    WHERE c.SimilarityScore >= @MinSimilarityScore
    ORDER BY c.SimilarityScore DESC, pb.ProductionDate DESC;

    DROP TABLE IF EXISTS #Candidates;
END;
GO

-- ============================================================
-- PART 6: REPORTING VIEWS
-- ============================================================

CREATE VIEW vw_ProductCatalog AS
SELECT
    p.ProductID, p.SKU, p.Name, p.Description, p.Specifications,
    p.BasePrice, p.StockQty, p.IsInStock,
    p.HasTrademarkBadge, p.HasVerifiedSupplierLabel, p.IsActive,
    c.Name        AS CategoryName,
    c.Slug        AS CategorySlug,
    img.ImageUrl  AS PrimaryImageUrl,
    CAST(ISNULL(AVG(CAST(r.Rating AS FLOAT)), 0) AS DECIMAL(3,2)) AS AvgRating,
    COUNT(r.ReviewID) AS ReviewCount
FROM Products p
JOIN  Categories c ON p.CategoryID = c.CategoryID
LEFT JOIN (
    SELECT ProductID, MIN(ImageUrl) AS ImageUrl
    FROM ProductImages WHERE IsPrimary = 1 GROUP BY ProductID
) img ON img.ProductID = p.ProductID
LEFT JOIN Reviews r ON r.ProductID = p.ProductID AND r.IsApproved = 1
GROUP BY
    p.ProductID, p.SKU, p.Name, p.Description, p.Specifications,
    p.BasePrice, p.StockQty, p.IsInStock,
    p.HasTrademarkBadge, p.HasVerifiedSupplierLabel, p.IsActive,
    c.Name, c.Slug, img.ImageUrl;
GO
select *from vw_ProductCatalog;

CREATE VIEW vw_OrderSummary AS
SELECT
    o.OrderID, o.OrderStatus, o.PaymentStatus, o.Subtotal, o.OrderPlacedAt,
    o.CancellationDecision,
    u.UserID, u.FullName AS CustomerName, u.Email AS CustomerEmail,
    u.CompanyName, u.Country,
    COUNT(oi.OrderItemID) AS TotalItems
FROM Orders o
JOIN  Users u ON o.UserID = u.UserID
LEFT JOIN OrderItems oi ON oi.OrderID = o.OrderID
GROUP BY
    o.OrderID, o.OrderStatus, o.PaymentStatus, o.Subtotal, o.OrderPlacedAt,
    o.CancellationDecision,
    u.UserID, u.FullName, u.Email, u.CompanyName, u.Country;
GO

select *from vw_OrderSummary;
-- ============================================================
-- VERIFICATION
-- ============================================================
SELECT name FROM sys.tables  ORDER BY name;
SELECT name FROM sys.procedures ORDER BY name;
SELECT CategoryID, Name, Slug, IsActive FROM Categories ORDER BY CategoryID;
SELECT UserID, Username, Email, Role, ApprovalStatus FROM Users;
SELECT ProductID, SKU, Name, BasePrice, StockQty FROM Products;
SELECT BatchID, BatchCode, ProductID, QuantityAvailable FROM Product_Batches ORDER BY BatchID;

USE master;
GO

-- Recreate the login (if it was dropped with the old database)
IF NOT EXISTS (SELECT 1 FROM sys.sql_logins WHERE name = 'tradenex_user')
BEGIN
    CREATE LOGIN tradenex_user WITH PASSWORD = 'TradeNex@2024!';
    PRINT 'Login created';
END
ELSE
BEGIN
    -- Login exists but password may have changed — reset it
    ALTER LOGIN tradenex_user WITH PASSWORD = 'TradeNex@2024!';
    PRINT 'Login password reset';
END
GO

USE TradeNex;
GO

-- Recreate the DB user mapped to the login
IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = 'tradenex_user')
BEGIN
    CREATE USER tradenex_user FOR LOGIN tradenex_user;
    PRINT 'DB user created';
END
GO

-- Grant permissions
ALTER ROLE db_datareader ADD MEMBER tradenex_user;
ALTER ROLE db_datawriter ADD MEMBER tradenex_user;
GO

-- Verify it works
EXECUTE AS LOGIN = 'tradenex_user';
SELECT SYSTEM_USER AS CurrentUser, DB_NAME() AS CurrentDB;
REVERT;
GO

USE TradeNex;
GO

-- Remove the unique constraint that blocks adding same variant twice
-- (reorders need to be able to add same variant to a new order)
IF EXISTS (
    SELECT 1 FROM sys.key_constraints
    WHERE name = 'UQ_CartItems_Cart_Variant'
)
BEGIN
    ALTER TABLE CartItems DROP CONSTRAINT UQ_CartItems_Cart_Variant;
    PRINT 'Dropped UQ_CartItems_Cart_Variant';
END

-- Add a softer unique constraint that includes BatchID
-- so same variant with different batch = allowed
-- same variant with same batch = blocked (true duplicate)
IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = 'UQ_CartItems_Cart_Variant_Batch'
    AND object_id = OBJECT_ID('CartItems')
)
BEGIN
    ALTER TABLE CartItems
    ADD CONSTRAINT UQ_CartItems_Cart_Variant_Batch
        UNIQUE (CartID, VariantID, BatchID);
    PRINT 'Added UQ_CartItems_Cart_Variant_Batch';
END
GO

-- Also fix OrderItems — remove unique constraint that blocks reorders
IF EXISTS (
    SELECT 1 FROM sys.key_constraints
    WHERE name = 'UQ_OrderItems_Order_Variant'
)
BEGIN
    ALTER TABLE OrderItems DROP CONSTRAINT UQ_OrderItems_Order_Variant;
    PRINT 'Dropped UQ_OrderItems_Order_Variant';
END
GO

USE TradeNex;
GO

-- Drop the broken constraint
IF EXISTS (
    SELECT 1 FROM sys.key_constraints
    WHERE name = 'UQ_Carts_User_Status'
)
BEGIN
    ALTER TABLE Carts DROP CONSTRAINT UQ_Carts_User_Status;
    PRINT 'Dropped UQ_Carts_User_Status';
END
GO

-- Only enforce one ACTIVE cart per user — allow multiple Converted/Abandoned
IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = 'UQ_Carts_User_Active'
    AND object_id = OBJECT_ID('Carts')
)
BEGIN
    CREATE UNIQUE INDEX UQ_Carts_User_Active
        ON Carts(UserID)
        WHERE Status = 'Active';
    PRINT 'Created filtered unique index — one Active cart per user';
END
GO

USE TradeNex;
GO

-- Clear BatchID from cart items where the batch is out of stock
UPDATE ci
SET ci.BatchID = NULL
FROM CartItems ci
JOIN Product_Batches pb ON ci.BatchID = pb.BatchID
WHERE pb.QuantityAvailable = 0;

-- Also clear any Converted carts that somehow got stuck as Active
-- (shouldn't happen after the constraint fix, but clean up just in case)
SELECT CartID, UserID, Status, CreatedAt
FROM Carts
ORDER BY UserID, CreatedAt DESC;
GO

-- ============================================================
-- PART 7: CUSTOM TRIGGERS
-- ============================================================

-- 1. Price Audit Table & Trigger
-- Tracks every time an admin changes a product price
CREATE TABLE ProductPriceHistory (
    HistoryID   INT IDENTITY(1,1) PRIMARY KEY,
    ProductID   INT,
    OldPrice    DECIMAL(10,2),
    NewPrice    DECIMAL(10,2),
    ChangedAt   DATETIME2 DEFAULT GETDATE(),
    CONSTRAINT FK_PriceHistory_Products FOREIGN KEY (ProductID) REFERENCES Products(ProductID)
);
GO
SELECT * FROM ProductPriceHistory
CREATE TRIGGER trg_ProductPriceAudit
ON Products
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF UPDATE(BasePrice)
    BEGIN
        INSERT INTO ProductPriceHistory (ProductID, OldPrice, NewPrice)
        SELECT 
            i.ProductID, 
            d.BasePrice, 
            i.BasePrice
        FROM inserted i
        JOIN deleted d ON i.ProductID = d.ProductID
        WHERE i.BasePrice <> d.BasePrice;
    END
END;
GO

-- 2. Low Stock Alert Table & Trigger
-- Automatically logs an alert when stock drops below 10 units
CREATE TABLE SystemAlerts (
    AlertID     INT IDENTITY(1,1) PRIMARY KEY,
    AlertType   NVARCHAR(50),
    Message     NVARCHAR(500),
    CreatedAt   DATETIME2 DEFAULT GETDATE()
);
GO

CREATE TRIGGER trg_LowStockAlert
ON Products
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF UPDATE(StockQty)
    BEGIN
        INSERT INTO SystemAlerts (AlertType, Message)
        SELECT 
            'Low Stock', 
            'Product ' + Name + ' (SKU: ' + SKU + ') is low on stock. Current Qty: ' + CAST(StockQty AS NVARCHAR(10))
        FROM inserted
        WHERE StockQty <= 10 AND StockQty > 0;
    END
END;
GO

SELECT * FROM SystemAlerts;
"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Plus, Minus, ShoppingCart, User, Search, Loader2 } from "lucide-react"
import { toast } from "sonner"
import TransactionTable from "@/components/TransactionTable"
import ProductViewer from "@/components/ProductViewer"
import ReceiptGenerator from "@/components/ReceiptGenerator"
import MyShopProducts from "@/components/MyShopProducts"
import type { Order, Product, User } from "@/pages/Dashboard"
import { api, getAuthHeaders } from "@/lib/api"

interface AttendeeInterfaceProps {
  onOrderSubmit: (order: Omit<Order, "id" | "createdAt" | "updatedAt">) => void
  orders: Order[]
  currentUser?: User
}

const AttendeeInterface = ({ onOrderSubmit, orders, currentUser }: AttendeeInterfaceProps) => {
  const [customerName, setCustomerName] = useState("")
  const [customerPhone, setCustomerPhone] = useState("")
  const [selectedProducts, setSelectedProducts] = useState<Product[]>([])
  const [availableProducts, setAvailableProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)

  // Products pagination and search state
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(12)
  const [totalProducts, setTotalProducts] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [searchTerm, setSearchTerm] = useState("")
  const [searchLocal, setSearchLocal] = useState("")

  // Orders pagination and search state
  const [myOrders, setMyOrders] = useState<Order[]>([])
  const [ordersLoading, setOrdersLoading] = useState(true)
  const [ordersCurrentPage, setOrdersCurrentPage] = useState(1)
  const [ordersPageSize, setOrdersPageSize] = useState(10)
  const [ordersTotalCount, setOrdersTotalCount] = useState(0)
  const [ordersTotalPages, setOrdersTotalPages] = useState(1)
  const [ordersSearchTerm, setOrdersSearchTerm] = useState("")
  const [ordersSearchLocal, setOrdersSearchLocal] = useState("")

  // Enhanced sample products with images
  // const availableProducts: Product[] = [
  //   {
  //     id: "1",
  //     name: "Luxury Sofa Set",
  //     price: 250000,
  //     category: "Living Room",
  //     quantity: 1,
  //     image: "/placeholder.svg?height=300&width=400",
  //   },
  //   {
  //     id: "2",
  //     name: "Coffee Table",
  //     price: 85000,
  //     category: "Living Room",
  //     quantity: 1,
  //     image: "/placeholder.svg?height=300&width=400",
  //   },
  //   {
  //     id: "3",
  //     name: "Dining Table",
  //     price: 180000,
  //     category: "Dining",
  //     quantity: 1,
  //     image: "/placeholder.svg?height=300&width=400",
  //   },
  //   {
  //     id: "4",
  //     name: "Wardrobe",
  //     price: 320000,
  //     category: "Bedroom",
  //     quantity: 1,
  //     image: "/placeholder.svg?height=300&width=400",
  //   },
  //   {
  //     id: "5",
  //     name: "Bookshelf",
  //     price: 120000,
  //     category: "Study",
  //     quantity: 1,
  //     image: "/placeholder.svg?height=300&width=400",
  //   },
  //   {
  //     id: "6",
  //     name: "TV Stand",
  //     price: 95000,
  //     category: "Living Room",
  //     quantity: 1,
  //     image: "/placeholder.svg?height=300&width=400",
  //   },
  //   {
  //     id: "7",
  //     name: "Office Chair",
  //     price: 75000,
  //     category: "Office",
  //     quantity: 1,
  //     image: "/placeholder.svg?height=300&width=400",
  //   },
  //   {
  //     id: "8",
  //     name: "Bed Frame",
  //     price: 180000,
  //     category: "Bedroom",
  //     quantity: 1,
  //     image: "/placeholder.svg?height=300&width=400",
  //   },
  //   {
  //     id: "9",
  //     name: "Kitchen Cabinet",
  //     price: 450000,
  //     category: "Kitchen",
  //     quantity: 1,
  //     image: "/placeholder.svg?height=300&width=400",
  //   },
  //   {
  //     id: "10",
  //     name: "Study Desk",
  //     price: 95000,
  //     category: "Study",
  //     quantity: 1,
  //     image: "/placeholder.svg?height=300&width=400",
  //   },
  // ]

  // Debounced search effect for products
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setSearchTerm(searchLocal)
      setCurrentPage(1) // Reset to first page when searching
    }, 500)

    return () => clearTimeout(timeoutId)
  }, [searchLocal])

  // Debounced search effect for orders
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setOrdersSearchTerm(ordersSearchLocal)
      setOrdersCurrentPage(1) // Reset to first page when searching
    }, 500)

    return () => clearTimeout(timeoutId)
  }, [ordersSearchLocal])

  // Fetch products with pagination and search - using shop-specific products
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        setLoading(true)

        // Debug: Check current user
        console.log("🔍 AttendeeInterface - Current User:", currentUser)
        console.log("🔍 AttendeeInterface - User Shop ID:", currentUser?.shopId)

        // Build query parameters
        const params = new URLSearchParams({
          page: currentPage.toString(),
          size: pageSize.toString(),
        })

        if (searchTerm.trim()) {
          params.append('search', searchTerm.trim())
        }

        // Use the correct products endpoint
        const endpoint = `${api.products.list}?${params.toString()}`
        console.log("🚀 Fetching products from:", endpoint)
        console.log("🔑 Auth headers:", getAuthHeaders())

        const res = await fetch(endpoint, {
          method: "GET",
          headers: getAuthHeaders(),
        })

        console.log("📡 Response status:", res.status)
        console.log("📡 Response headers:", Object.fromEntries(res.headers.entries()))

        const json = await res.json()
        console.log("📦 API Response:", json)

        if (!res.ok) {
          console.error("❌ API Error Response:", json)
          throw new Error(json.message || `HTTP ${res.status}: Failed to fetch products`)
        }

        if (!json.status) {
          console.error("❌ API returned unsuccessful status:", json)
          throw new Error(json.message || "API returned unsuccessful status")
        }

        // Handle shop-specific products response structure
        let products = []
        let total = 0
        let totalPages = 1

        if (json.data && Array.isArray(json.data)) {
          // Products response - map to expected format with shop-specific fields
          products = json.data.map(product => ({
            id: product.id,
            name: product.name,
            description: product.description,
            price: product.price,
            image: product.image,
            category: product.category,
            // Map API fields to expected shop-specific fields
            assignedQuantity: product.assignedQuantity || product.totalStock || 0,
            shopAvailableQuantity: product.shopAvailableQuantity || product.availableStock || 0,
            shopSoldQuantity: product.shopSoldQuantity || 0,
            // Keep these for compatibility
            totalStock: product.totalStock || 0,
            availableStock: product.availableStock || 0,
            // Additional info if available
            assignedAt: product.assignedAt,
            assignmentWarehouse: product.assignmentWarehouse,
            productWarehouse: product.productWarehouse
          }))

          // Handle pagination metadata
          if (json.pagination) {
            total = json.pagination.total || products.length
            totalPages = json.pagination.totalPages || Math.ceil(total / pageSize)
          } else {
            total = products.length
            totalPages = Math.ceil(total / pageSize)
          }
        } else if (json.data && json.data.data && Array.isArray(json.data.data)) {
          // Nested response structure
          products = json.data.data.map(product => ({
            id: product.id,
            name: product.name,
            description: product.description,
            price: product.price,
            image: product.image,
            category: product.category,
            // Map API fields to expected shop-specific fields
            assignedQuantity: product.assignedQuantity || product.totalStock || 0,
            shopAvailableQuantity: product.shopAvailableQuantity || product.availableStock || 0,
            shopSoldQuantity: product.shopSoldQuantity || 0,
            // Keep these for compatibility
            totalStock: product.totalStock || 0,
            availableStock: product.availableStock || 0,
            // Additional info if available
            assignedAt: product.assignedAt,
            assignmentWarehouse: product.assignmentWarehouse,
            productWarehouse: product.productWarehouse
          }))
          total = json.data.total || products.length
          totalPages = json.data.totalPages || Math.ceil(total / pageSize)
        } else {
          console.warn("Unexpected products API response structure:", json)
          products = []
          total = 0
          totalPages = 1
        }

        setAvailableProducts(products)
        setTotalProducts(total)
        setTotalPages(totalPages)

        if (products.length === 0) {
          console.log("ℹ️ No products found for shop")
          toast.info("No products assigned to your shop yet. Contact admin to assign products.")
        } else {
          console.log(`✅ Successfully loaded ${products.length} products`)
          if (searchTerm.trim()) {
            toast.success(`Found ${total} shop products matching "${searchTerm}"`)
          }
        }
      } catch (err: any) {
        console.error("❌ Error fetching shop products:", err)



        // Provide more specific error messages
        if (err.message.includes('404') || err.message.includes('not found')) {
          console.error("❌ Products not found")
          toast.error("No products found. Please contact admin.")
        } else if (err.message.includes('401') || err.message.includes('unauthorized')) {
          console.error("❌ Authentication error")
          toast.error("Authentication failed. Please log in again.")
        } else if (err.message.includes('403') || err.message.includes('forbidden')) {
          console.error("❌ Permission error")
          toast.error("You don't have permission to view products. Contact admin.")
        } else {
          console.error("❌ General error:", err.message)
          toast.error("Failed to fetch products: " + err.message)
        }

        setAvailableProducts([])
        setTotalProducts(0)
        setTotalPages(1)
      } finally {
        setLoading(false)
      }
    }

    // Only fetch if we have a current user
    if (currentUser?.id) {
      fetchProducts()
    } else {
      console.warn("⚠️ No current user found, skipping product fetch")
      setLoading(false)
    }
  }, [currentPage, pageSize, searchTerm, currentUser?.id])

  // Fetch orders with pagination and search
  useEffect(() => {
    const fetchOrders = async () => {
      if (!currentUser?.id) return

      try {
        setOrdersLoading(true)

        // Build query parameters for orders
        const params = new URLSearchParams({
          page: ordersCurrentPage.toString(),
          limit: ordersPageSize.toString(),
          attendeeId: currentUser.id, // Filter by current attendee
        })

        // Add search term if provided
        if (ordersSearchTerm.trim()) {
          params.append('search', ordersSearchTerm.trim())
        }

        console.log('Fetching orders with params:', params.toString())

        const response = await fetch(`${api.orders.list}?${params.toString()}`, {
          method: 'GET',
          headers: getAuthHeaders(),
        })

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`)
        }

        const data = await response.json()
        console.log('Orders API response:', data)

        if (data.status && data.data) {
          // Handle different response structures
          let ordersData = []
          let totalCount = 0

          if (Array.isArray(data.data)) {
            // Direct array response
            ordersData = data.data
            totalCount = data.totalCount || data.data.length
          } else if (data.data.data && Array.isArray(data.data.data)) {
            // Nested data structure
            ordersData = data.data.data
            totalCount = data.data.totalCount || data.data.data.length
          }

          // Transform orders data to ensure proper structure
          const transformedOrders = ordersData.map((order: any) => ({
            ...order,
            products: order?.OrderItem?.map((item: any) => ({
              ...item.product,
              quantity: item.quantity,
            })) || order.products || [],
            createdAt: new Date(order.createdAt),
            updatedAt: new Date(order.updatedAt),
          }))

          setMyOrders(transformedOrders)
          setOrdersTotalCount(totalCount)
          setOrdersTotalPages(Math.ceil(totalCount / ordersPageSize))

          console.log('Orders processed:', {
            orders: transformedOrders.length,
            totalCount,
            totalPages: Math.ceil(totalCount / ordersPageSize),
            currentPage: ordersCurrentPage
          })
        } else {
          console.warn('Invalid orders API response structure:', data)
          setMyOrders([])
          setOrdersTotalCount(0)
          setOrdersTotalPages(1)
        }
      } catch (err: any) {
        console.error("Error fetching orders:", err)
        toast.error("Failed to fetch orders: " + err.message)
        setMyOrders([])
        setOrdersTotalCount(0)
        setOrdersTotalPages(1)
      } finally {
        setOrdersLoading(false)
      }
    }

    fetchOrders()
  }, [ordersCurrentPage, ordersPageSize, ordersSearchTerm, currentUser?.id])

  const addProduct = (product: Product) => {
    const existing = selectedProducts.find((p) => p.id === product.id)
    if (existing) {
      setSelectedProducts((prev) => prev.map((p) => (p.id === product.id ? { ...p, quantity: p.quantity + 1 } : p)))
    } else {
      setSelectedProducts((prev) => [...prev, { ...product, quantity: 1 }])
    }
    toast.success(`${product.name} added to selection`)
  }

  const removeProduct = (productId: string) => {
    setSelectedProducts((prev) => prev.filter((p) => p.id !== productId))
    toast.info("Product removed from selection")
  }

  const updateQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      removeProduct(productId)
      return
    }
    setSelectedProducts((prev) => prev.map((p) => (p.id === productId ? { ...p, quantity } : p)))
  }

  const getTotalAmount = () => {
    return selectedProducts.reduce((total, product) => total + product.price * product.quantity, 0)
  }

  // Auto-refresh function to reload products after any operation
  const refreshProductsData = async () => {
    try {
      setLoading(true)

      // Build query parameters
      const params = new URLSearchParams({
        page: currentPage.toString(),
        size: pageSize.toString(),
      })

      if (searchTerm.trim()) {
        params.append('search', searchTerm.trim())
      }

      const endpoint = `${api.products.list}?${params.toString()}`
      console.log("Refreshing products from:", endpoint)

      const res = await fetch(endpoint, {
        method: "GET",
        headers: getAuthHeaders(),
      })

      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`)
      }

      const response = await res.json()
      console.log("Refresh API Response:", response)

      if (response.status && response.data) {
        // Transform shop products data to include shop-specific stock fields
        let products = []
        let total = 0
        let totalPages = 1

        if (Array.isArray(response.data)) {
          products = response.data.map(product => ({
            id: product.id,
            name: product.name,
            description: product.description,
            price: product.price,
            image: product.image,
            category: product.category,
            // Map API fields to expected shop-specific fields
            assignedQuantity: product.assignedQuantity || product.totalStock || 0,
            shopAvailableQuantity: product.shopAvailableQuantity || product.availableStock || 0,
            shopSoldQuantity: product.shopSoldQuantity || 0,
            // Keep these for compatibility
            totalStock: product.totalStock || 0,
            availableStock: product.availableStock || 0,
            // Additional info if available
            assignedAt: product.assignedAt,
            assignmentWarehouse: product.assignmentWarehouse,
            productWarehouse: product.productWarehouse
          }))

          // Handle pagination metadata
          if (response.pagination) {
            total = response.pagination.total || products.length
            totalPages = response.pagination.totalPages || Math.ceil(total / pageSize)
          } else {
            total = products.length
            totalPages = Math.ceil(total / pageSize)
          }
        } else if (response.data.data && Array.isArray(response.data.data)) {
          products = response.data.data.map(shopProduct => ({
            id: shopProduct.id,
            name: shopProduct.name,
            description: shopProduct.description,
            price: shopProduct.price,
            image: shopProduct.image,
            category: shopProduct.category,
            // Use shop-specific stock fields
            assignedQuantity: shopProduct.assignedQuantity || 0,
            shopAvailableQuantity: shopProduct.shopAvailableQuantity || 0,
            shopSoldQuantity: shopProduct.shopSoldQuantity || 0,
            // Keep these for compatibility
            totalStock: shopProduct.assignedQuantity || 0,
            availableStock: shopProduct.shopAvailableQuantity || 0,
            // Additional shop info
            assignedAt: shopProduct.assignedAt,
            assignmentWarehouse: shopProduct.assignmentWarehouse,
            productWarehouse: shopProduct.productWarehouse
          }))
          total = response.data.total || products.length
          totalPages = response.data.totalPages || Math.ceil(total / pageSize)
        }

        setAvailableProducts(products)
        setTotalProducts(total)
        setTotalPages(totalPages)
        console.log("Products refreshed successfully with shop-specific stock data")
      }
    } catch (err: any) {
      console.error("Error refreshing products:", err)
    } finally {
      setLoading(false)
    }
  }

  // const handleSubmitOrder = () => {
  //   if (!customerName.trim()) {
  //     toast.error("Please enter customer name")
  //     return
  //   }

  //   if (selectedProducts.length === 0) {
  //     toast.error("Please select at least one product")
  //     return
  //   }

  //   const newOrder = {
  //     customerName: customerName.trim(),
  //     customerPhone: customerPhone.trim() || undefined,
  //     products: selectedProducts,
  //     status: "pending_payment" as const,
  //     attendee: "James - Tablet A",
  //     paymentStatus: "pending" as const,
  //     totalAmount: getTotalAmount(),
  //     receiptId: `RCP-${String(Date.now()).slice(-6)}`,
  //   }

  //   onOrderSubmit(newOrder)
  //   toast.success("Order submitted to reception!")

  //   // Reset form
  //   setCustomerName("")
  //   setCustomerPhone("")
  //   setSelectedProducts([])
  // }

  // Filter orders for this attendee

  const handleSubmitOrder = async () => {
    if (!customerName.trim()) {
      toast.error("Please enter customer name")
      return
    }

    if (selectedProducts.length === 0) {
      toast.error("Please select at least one product")
      return
    }

    const attendee = JSON.parse(localStorage.getItem("currentUser") || "{}")

    // Transform products to match API specification (only id and quantity)
    const transformedProducts = selectedProducts.map(product => ({
      id: product.id,
      quantity: product.quantity
    }))

    const totalAmount = getTotalAmount()
    const newOrder = {
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      products: transformedProducts,
      status: "pending_payment" as const,
      attendeeId: attendee.id,
      paymentStatus: "pending" as const,
      totalAmount: totalAmount,
      paidAmount: 0,                                    // ✅ Initialize with 0
      balanceAmount: totalAmount,                       // ✅ Initialize with total amount
      paymentHistory: [],                               // ✅ Initialize empty array
      minimumPaymentPercentage: 70,                     // ✅ Default 70%
      receiptId: `RCP-${String(Date.now()).slice(-6)}`,
    }

    try {
      const response = await fetch(api.orders.create, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(newOrder),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.message || "Failed to submit order")
      }

      toast.success("Order submitted to reception!")

      // Reset form
      setCustomerName("")
      setCustomerPhone("")
      setSelectedProducts([])

      // Auto-refresh products data to update stock levels
      await refreshProductsData()
    } catch (error: any) {
      console.error("Order submission error:", error)
      toast.error(error.message || "Something went wrong while submitting order")
    }
  }
  // const categories = ["all", ...new Set(availableProducts.map((p) => p.category))]

  // Orders are now fetched with server-side filtering, no need for client-side filtering

  return (
    <div className="space-y-4 lg:space-y-6">


      <Tabs defaultValue="products" className="w-full">
        <TabsList className="grid w-full grid-cols-4 mb-6">
          <TabsTrigger value="products" className="text-xs lg:text-sm">
            Product Catalog
          </TabsTrigger>
          <TabsTrigger value="create-order" className="text-xs lg:text-sm">
            Create Order
          </TabsTrigger>
          <TabsTrigger value="my-orders" className="text-xs lg:text-sm">
            My Orders ({myOrders.length})
          </TabsTrigger>
          <TabsTrigger value="shop-products" className="text-xs lg:text-sm">
            Shop Products
          </TabsTrigger>
        </TabsList>

        <TabsContent value="products">
          <div className="space-y-4">
            {/* Search Input */}
            <Card>
              <CardContent className="pt-6">
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="flex-1">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                      <Input
                        placeholder="Search products by name or category..."
                        value={searchLocal}
                        onChange={(e) => setSearchLocal(e.target.value)}
                        className="pl-10"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            setSearchTerm(searchLocal)
                          }
                        }}
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-600">Show:</span>
                    <Select value={pageSize.toString()} onValueChange={(value) => setPageSize(Number(value))}>
                      <SelectTrigger className="w-20">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="6">6</SelectItem>
                        <SelectItem value="12">12</SelectItem>
                        <SelectItem value="24">24</SelectItem>
                        <SelectItem value="48">48</SelectItem>
                      </SelectContent>
                    </Select>
                    <span className="text-sm text-gray-600">per page</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Loading State */}
            {loading && (
              <Card>
                <CardContent className="text-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
                  <p className="text-gray-600">Loading products...</p>
                </CardContent>
              </Card>
            )}

            {/* Product Viewer */}
            {!loading && (
              <ProductViewer
                products={availableProducts}
                onAddToCart={addProduct}
                showAddToCart={true}
                title="Product Catalog - Show to Customer"
                // Pass pagination info for display
                currentPage={currentPage}
                totalPages={totalPages}
                totalProducts={totalProducts}
                onPageChange={setCurrentPage}
                onPageSizeChange={setPageSize}
                pageSize={pageSize}
              />
            )}
          </div>
        </TabsContent>

        <TabsContent value="create-order" className="space-y-4 lg:space-y-6">
          {/* Customer Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-green-600 text-lg lg:text-xl">
                <User className="h-5 w-5" />
                Customer Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="customerName">Customer Name *</Label>
                  <Input
                    id="customerName"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Enter customer's full name"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="customerPhone">Phone Number (Optional)</Label>
                  <Input
                    id="customerPhone"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+234..."
                    className="mt-1"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Selected Products */}
          {selectedProducts.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-green-600">
                  <ShoppingCart className="h-5 w-5" />
                  Selected Products ({selectedProducts.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 mb-4">
                  {selectedProducts.map((product) => (
                    <div
                      key={product.id}
                      className="flex flex-col lg:flex-row items-start lg:items-center justify-between p-3 bg-gray-50 rounded-lg space-y-3 lg:space-y-0"
                    >
                      <div className="flex items-center gap-3 flex-1">
                        <img
                          src={product.image || "/placeholder.svg?height=50&width=50"}
                          alt={product.name}
                          className="w-12 h-12 object-cover rounded"
                          onError={(e) => {
                            e.currentTarget.src = "/placeholder.svg?height=50&width=50"
                          }}
                        />
                        <div className="flex-1">
                          <h4 className="font-semibold">{product.name}</h4>
                          <p className="text-sm text-gray-600">₦{product.price.toLocaleString()} each</p>
                          <p className="text-xs text-gray-500">Category: {typeof product.category === 'object' ? product.category?.name || 'Uncategorized' : product.category || 'Uncategorized'}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 w-full lg:w-auto justify-between lg:justify-end">
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateQuantity(product.id, product.quantity - 1)}
                          >
                            <Minus className="h-4 w-4" />
                          </Button>
                          <span className="w-8 text-center font-semibold">{product.quantity}</span>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateQuantity(product.id, product.quantity + 1)}
                          >
                            <Plus className="h-4 w-4" />
                          </Button>
                        </div>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => removeProduct(product.id)}
                          className="ml-2"
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="border-t pt-4">
                  <div className="flex flex-col lg:flex-row justify-between items-center mb-4 space-y-2 lg:space-y-0">
                    <span className="text-lg font-semibold">Total Amount:</span>
                    <span className="text-2xl font-bold text-green-600">₦{getTotalAmount().toLocaleString()}</span>
                  </div>

                  <Button
                    onClick={handleSubmitOrder}
                    className="w-full bg-green-600 hover:bg-green-700 text-lg py-3"
                    size="lg"
                  >
                    Submit Order to Reception
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="my-orders">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>My Orders</span>
                <div className="text-sm font-normal text-muted-foreground">
                  {ordersTotalCount} total orders
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Search and Controls */}
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="flex-1">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                    <Input
                      placeholder="Search orders by receipt ID, customer name..."
                      value={ordersSearchLocal}
                      onChange={(e) => setOrdersSearchLocal(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>
                <div className="flex gap-2">
                  <Select value={ordersPageSize.toString()} onValueChange={(value) => {
                    setOrdersPageSize(Number(value))
                    setOrdersCurrentPage(1)
                  }}>
                    <SelectTrigger className="w-24">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="5">5</SelectItem>
                      <SelectItem value="10">10</SelectItem>
                      <SelectItem value="20">20</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Orders Table */}
              {ordersLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                  <span className="ml-2 text-gray-600">Loading orders...</span>
                </div>
              ) : (
                <>
                  <TransactionTable
                    orders={myOrders}
                    title=""
                    showActions={true}
                    isServerSidePagination={true}
                    currentPage={ordersCurrentPage}
                    totalPages={ordersTotalPages}
                    pageSize={ordersPageSize}
                    totalCount={ordersTotalCount}
                    onPageChange={setOrdersCurrentPage}
                  />

                  {/* Pagination Controls */}
                  {ordersTotalPages > 1 && (
                    <div className="flex items-center justify-between">
                      <div className="text-sm text-gray-600">
                        Showing {((ordersCurrentPage - 1) * ordersPageSize) + 1} to {Math.min(ordersCurrentPage * ordersPageSize, ordersTotalCount)} of {ordersTotalCount} orders
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setOrdersCurrentPage(prev => Math.max(1, prev - 1))}
                          disabled={ordersCurrentPage === 1}
                        >
                          Previous
                        </Button>
                        <span className="text-sm">
                          Page {ordersCurrentPage} of {ordersTotalPages}
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setOrdersCurrentPage(prev => Math.min(ordersTotalPages, prev + 1))}
                          disabled={ordersCurrentPage === ordersTotalPages}
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="shop-products">
          <MyShopProducts
            currentUser={currentUser}
            userShopId={currentUser?.shopId}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}

export default AttendeeInterface

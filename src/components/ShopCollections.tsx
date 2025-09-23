import React, { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import {
  ShoppingCart,
  Search,
  Filter,
  Plus,
  Minus,
  Package,
  Eye,
  Loader2,
  X,
  CheckCircle,
  Download,
  Share,
  Receipt,
  Clock
} from "lucide-react"
import { toast } from "sonner"
import { api, getAuthHeaders } from "@/lib/api"
import ReceiptGenerator from "./ReceiptGenerator"
import OptimizedImage from "./ui/OptimizedImage"

// Types based on the API response
interface Category {
  id: string
  name: string
  description: string
}

interface Warehouse {
  id: string
  name: string
  location: string
}

interface Product {
  id: string
  name: string
  description: string
  price: number
  image: string | null
  totalStock: number
  availableStock: number
  createdAt: string
  category: Category
  warehouse: Warehouse
}

interface CartItem {
  product: Product
  quantity: number
}

interface ProductsResponse {
  data: Product[]
  pagination: {
    page: number
    size: number
    total: number
    totalPages: number
    hasNext: boolean
    hasPrevious: boolean
  }
  summary: {
    totalAvailableProducts: number
    productsOnPage: number
    totalStock: number
    priceRange: {
      min: number
      max: number
    }
  }
  filters: {
    search: string | null
    category: string | null
    minPrice: number | null
    maxPrice: number | null
  }
}

interface OrderRequest {
  customerName: string
  customerPhone: string
  deliveryAddress: string
  customerNotes?: string
  items: {
    productId: string
    quantity: number
  }[]
}

const ShopCollections: React.FC = () => {
  // State management
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [cart, setCart] = useState<CartItem[]>([])
  const [loading, setLoading] = useState(false)
  const [submittingOrder, setSubmittingOrder] = useState(false)
  const [viewingImage, setViewingImage] = useState<{ src: string; alt: string } | null>(null)
  const [orderSuccess, setOrderSuccess] = useState<{
    id: string
    receiptId: string
    customerName: string
    customerPhone: string
    deliveryAddress?: string
    customerNotes?: string
    totalAmount: number
    status: string
    paymentStatus: string
    createdAt: string
    attendee?: { fullName: string }
    shop?: { name: string }
    products: Array<{
      id: string
      name: string
      price: number
      quantity: number
      image?: string | null
    }>
  } | null>(null)
  
  // Filter states
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedCategory, setSelectedCategory] = useState<string>("all")
  const [minPrice, setMinPrice] = useState<string>("")
  const [maxPrice, setMaxPrice] = useState<string>("")
  
  // Pagination and summary
  const [pagination, setPagination] = useState({
    page: 1,
    size: 20,
    total: 0,
    totalPages: 1,
    hasNext: false,
    hasPrevious: false
  })
  const [summary, setSummary] = useState({
    totalAvailableProducts: 0,
    productsOnPage: 0,
    totalStock: 0,
    priceRange: { min: 0, max: 0 }
  })
  
  // Order form states
  const [showOrderForm, setShowOrderForm] = useState(false)
  const [orderForm, setOrderForm] = useState({
    customerName: "",
    customerPhone: "",
    deliveryAddress: "",
    customerNotes: ""
  })

  // Fetch available products
  const fetchProducts = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: currentPage.toString(),
        size: pageSize.toString(),
      })

      if (searchTerm.trim()) params.append('search', searchTerm.trim())
      if (selectedCategory && selectedCategory !== 'all') params.append('category', selectedCategory)
      if (minPrice.trim()) params.append('minPrice', minPrice.trim())
      if (maxPrice.trim()) params.append('maxPrice', maxPrice.trim())

      const endpoint = `${api.products.available}?${params.toString()}`

      const response = await fetch(endpoint, {
        headers: getAuthHeaders(),
      })

      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`Failed to fetch products: ${response.status} - ${errorText}`)
      }

      const response_data = await response.json()

      // Handle your specific API response format: { status, message, data: { data, pagination, summary, filters } }
      if (!response_data.status) {
        throw new Error(response_data.message || "API request failed")
      }

      const data = response_data.data // Extract the actual data object
      const productsArray: Product[] = data.data || []

      // Set the data
      setProducts(productsArray)
      setPagination(data.pagination || {
        page: 1,
        size: 20,
        total: 0,
        totalPages: 1,
        hasNext: false,
        hasPrevious: false
      })
      setSummary(data.summary || {
        totalAvailableProducts: 0,
        productsOnPage: 0,
        totalStock: 0,
        priceRange: { min: 0, max: 0 }
      })

    } catch (error: any) {
      console.error("Error fetching products:", error)
      toast.error(error.message || "Failed to fetch products")
    } finally {
      setLoading(false)
    }
  }

  // Fetch categories for filter
  const fetchCategories = async () => {
    try {
      const response = await fetch(api.products.categories, {
        headers: getAuthHeaders(),
      })

      if (response.ok) {
        const data = await response.json()
        setCategories(Array.isArray(data) ? data : data.data || [])
      }
    } catch (error) {
      console.error("Error fetching categories:", error)
    }
  }

  // Add to cart
  const addToCart = (product: Product) => {
    setCart(prevCart => {
      const existingItem = prevCart.find(item => item.product.id === product.id)
      if (existingItem) {
        if (existingItem.quantity < product.availableStock) {
          return prevCart.map(item =>
            item.product.id === product.id
              ? { ...item, quantity: item.quantity + 1 }
              : item
          )
        } else {
          toast.error("Cannot add more items than available stock")
          return prevCart
        }
      } else {
        return [...prevCart, { product, quantity: 1 }]
      }
    })
    toast.success(`${product.name} added to cart`)
  }

  // Update cart quantity
  const updateCartQuantity = (productId: string, newQuantity: number) => {
    if (newQuantity <= 0) {
      removeFromCart(productId)
      return
    }

    setCart(prevCart =>
      prevCart.map(item => {
        if (item.product.id === productId) {
          const maxQuantity = item.product.availableStock
          const quantity = Math.min(newQuantity, maxQuantity)
          if (quantity < newQuantity) {
            toast.error("Cannot exceed available stock")
          }
          return { ...item, quantity }
        }
        return item
      })
    )
  }

  // Remove from cart
  const removeFromCart = (productId: string) => {
    setCart(prevCart => prevCart.filter(item => item.product.id !== productId))
    toast.success("Item removed from cart")
  }

  // Calculate cart total
  const cartTotal = cart.reduce((total, item) => total + (item.product.price * item.quantity), 0)
  const cartItemCount = cart.reduce((total, item) => total + item.quantity, 0)

  // Receipt functions
  const generateReceiptText = (orderData: typeof orderSuccess) => {
    if (!orderData) return ""

    const date = new Date().toLocaleDateString()
    const time = new Date().toLocaleTimeString()

    let receipt = `🧾 RECEIPT\n`
    receipt += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`
    receipt += `📅 Date: ${date} ${time}\n`
    receipt += `🧾 Receipt ID: ${orderData.receiptId}\n`
    receipt += `👤 Customer: ${orderData.customerName}\n`
    receipt += `📞 Phone: ${orderData.customerPhone}\n`
    receipt += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`

    receipt += `📦 ITEMS:\n`
    orderData.products.forEach((product, index) => {
      receipt += `${index + 1}. ${product.name}\n`
      receipt += `   Qty: ${product.quantity} × ₦${product.price.toLocaleString()}\n`
      receipt += `   Subtotal: ₦${(product.quantity * product.price).toLocaleString()}\n\n`
    })

    receipt += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`
    receipt += `💰 TOTAL: ₦${orderData.totalAmount.toLocaleString()}\n`
    receipt += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`
    receipt += `Thank you for your order! 🙏\n`
    receipt += `Shop Collections - Your trusted partner`

    return receipt
  }

  const shareReceipt = () => {
    if (!orderSuccess) return

    const receiptText = generateReceiptText(orderSuccess)

    if (navigator.share) {
      // Use native share API if available
      navigator.share({
        title: `Receipt ${orderSuccess.receiptId}`,
        text: receiptText,
      }).then(() => {
        toast.success("Receipt shared successfully")
      }).catch((error) => {
        console.error('Error sharing:', error)
        // Fallback to clipboard
        fallbackToClipboard(receiptText)
      })
    } else {
      // Fallback to clipboard
      fallbackToClipboard(receiptText)
    }
  }

  const fallbackToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      toast.success("Receipt copied to clipboard! You can now share it on any platform.")
    }).catch((error) => {
      console.error('Error copying to clipboard:', error)
      toast.error("Failed to copy receipt. Please try again.")
    })
  }



  // Submit order
  const submitOrder = async () => {
    if (cart.length === 0) {
      toast.error("Cart is empty")
      return
    }

    if (!orderForm.customerName.trim() || !orderForm.customerPhone.trim()) {
      toast.error("Customer name and phone are required")
      return
    }

    setSubmittingOrder(true)
    try {
      const orderRequest: OrderRequest = {
        customerName: orderForm.customerName.trim(),
        customerPhone: orderForm.customerPhone.trim(),
        deliveryAddress: orderForm.deliveryAddress.trim(),
        customerNotes: orderForm.customerNotes.trim() || undefined,
        items: cart.map(item => ({
          productId: item.product.id,
          quantity: item.quantity
        }))
      }

      const response = await fetch(api.orders.customerOrder, {
        method: "POST",
        headers: {
          ...getAuthHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify(orderRequest),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.message || `Failed to place order: ${response.status}`)
      }

      const result = await response.json()

      if (result.status) {
        toast.success(result.message || "Order placed successfully!")

        // Store order success data for receipt
        setOrderSuccess({
          id: result.data?.id || 'N/A',
          receiptId: result.data?.receiptId || `RCP-${Date.now()}`,
          customerName: orderForm.customerName,
          customerPhone: orderForm.customerPhone,
          deliveryAddress: orderForm.deliveryAddress,
          customerNotes: orderForm.customerNotes,
          totalAmount: cartTotal,
          status: 'pending_payment',
          paymentStatus: 'pending',
          createdAt: new Date().toISOString(),
          // Set attendee and shop to "online" when null
          attendee: result.data?.attendee || { fullName: 'Online' },
          shop: result.data?.shop || { name: 'Online' },
          products: cart.map(item => ({
            id: item.product.id,
            name: item.product.name,
            price: item.product.price,
            quantity: item.quantity,
            image: item.product.image
          }))
        })

        // Reset cart and form
        setCart([])
        setOrderForm({
          customerName: "",
          customerPhone: "",
          deliveryAddress: "",
          customerNotes: ""
        })
        setShowOrderForm(false)

        // Refresh products to update stock
        await fetchProducts()
      } else {
        throw new Error(result.message || "Failed to place order")
      }
      
    } catch (error: any) {
      console.error("Error submitting order:", error)
      toast.error(error.message || "Failed to place order")
    } finally {
      setSubmittingOrder(false)
    }
  }

  // Effects
  useEffect(() => {
    fetchCategories()
  }, [])

  useEffect(() => {
    fetchProducts()
  }, [currentPage, pageSize, searchTerm, selectedCategory, minPrice, maxPrice])

  // Reset to first page when filters change
  useEffect(() => {
    if (currentPage !== 1) {
      setCurrentPage(1)
    }
  }, [searchTerm, selectedCategory, minPrice, maxPrice])

  return (
    <div className="space-y-6 pb-20 sm:pb-6">


      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">Shop Collections</h1>
          <p className="text-sm sm:text-base text-gray-600">Browse and order from our available products</p>
        </div>

        {/* Cart Summary - Desktop */}
        <div className="hidden sm:flex items-center gap-4">
          <div className="text-sm text-gray-600">
            {summary?.totalAvailableProducts || 0} products available
          </div>
          <Dialog open={showOrderForm} onOpenChange={setShowOrderForm}>
            <DialogTrigger asChild>
              <Button className="relative" disabled={cart.length === 0}>
                <ShoppingCart className="h-4 w-4 mr-2" />
                Cart ({cartItemCount})
                {cartItemCount > 0 && (
                  <Badge variant="destructive" className="absolute -top-2 -right-2 h-5 w-5 rounded-full p-0 flex items-center justify-center text-xs">
                    {cartItemCount}
                  </Badge>
                )}
              </Button>
            </DialogTrigger>

            {/* Cart Dialog Content */}
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto w-[95vw] sm:w-full">
              <DialogHeader>
                <DialogTitle className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <span className="text-lg sm:text-xl">Shopping Cart ({cartItemCount} items)</span>
                  <span className="text-xl sm:text-lg font-bold text-green-600">₦{cartTotal.toLocaleString()}</span>
                </DialogTitle>
              </DialogHeader>

              <div className="space-y-6">
                {/* Cart Items */}
                <div className="space-y-3 max-h-60 sm:max-h-80 overflow-y-auto">
                  {cart.map((item) => (
                    <div key={item.product.id} className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 p-3 sm:p-4 border rounded-lg">
                      <div className="flex items-center gap-3 sm:gap-4">
                        <OptimizedImage
                          src={item.product.image}
                          alt={item.product.name}
                          className="w-12 h-12 sm:w-16 sm:h-16 object-cover rounded"
                        />

                        <div className="flex-1">
                          <h4 className="font-semibold text-sm sm:text-base">{item.product.name}</h4>
                          <p className="text-xs sm:text-sm text-gray-600">{item.product.category.name}</p>
                          <p className="text-sm sm:text-lg font-bold text-green-600">₦{item.product.price.toLocaleString()}</p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4">
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => updateCartQuantity(item.product.id, item.quantity - 1)}
                            className="h-8 w-8 p-0"
                          >
                            <Minus className="h-3 w-3" />
                          </Button>
                          <span className="w-8 sm:w-12 text-center font-semibold text-sm">{item.quantity}</span>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => updateCartQuantity(item.product.id, item.quantity + 1)}
                            disabled={item.quantity >= item.product.availableStock}
                            className="h-8 w-8 p-0"
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                        </div>

                        <div className="text-right">
                          <p className="font-bold text-sm sm:text-base">₦{(item.product.price * item.quantity).toLocaleString()}</p>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => removeFromCart(item.product.id)}
                            className="text-red-600 hover:text-red-700 mt-1"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Order Form */}
                <div className="space-y-4 border-t pt-6">
                  <h3 className="text-lg font-semibold">Customer Information</h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="customerName">Customer Name *</Label>
                      <Input
                        id="customerName"
                        value={orderForm.customerName}
                        onChange={(e) => setOrderForm(prev => ({ ...prev, customerName: e.target.value }))}
                        placeholder="Enter customer name"
                      />
                    </div>

                    <div>
                      <Label htmlFor="customerPhone">Customer Phone *</Label>
                      <Input
                        id="customerPhone"
                        value={orderForm.customerPhone}
                        onChange={(e) => setOrderForm(prev => ({ ...prev, customerPhone: e.target.value }))}
                        placeholder="Enter customer phone"
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="deliveryAddress">Delivery Address</Label>
                    <Textarea
                      id="deliveryAddress"
                      value={orderForm.deliveryAddress}
                      onChange={(e) => setOrderForm(prev => ({ ...prev, deliveryAddress: e.target.value }))}
                      placeholder="Enter delivery address"
                      rows={3}
                    />
                  </div>

                  <div>
                    <Label htmlFor="customerNotes">Customer Notes</Label>
                    <Textarea
                      id="customerNotes"
                      value={orderForm.customerNotes}
                      onChange={(e) => setOrderForm(prev => ({ ...prev, customerNotes: e.target.value }))}
                      placeholder="Any special instructions or notes"
                      rows={2}
                    />
                  </div>
                </div>

                {/* Order Summary */}
                <div className="border-t pt-6">
                  <div className="flex justify-between items-center mb-4">
                    <span className="text-lg font-semibold">Total Amount:</span>
                    <span className="text-2xl font-bold text-green-600">₦{cartTotal.toLocaleString()}</span>
                  </div>

                  <div className="flex gap-4">
                    <Button
                      variant="outline"
                      onClick={() => setShowOrderForm(false)}
                      className="flex-1"
                    >
                      Continue Shopping
                    </Button>
                    <Button
                      onClick={submitOrder}
                      disabled={submittingOrder || cart.length === 0}
                      className="flex-1"
                    >
                      {submittingOrder ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Placing Order...
                        </>
                      ) : (
                        <>
                          <CheckCircle className="h-4 w-4 mr-2" />
                          Place Order
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            {/* Search */}
            <div className="lg:col-span-2">
              <Label htmlFor="search">Search Products</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <Input
                  id="search"
                  placeholder="Search by name or description..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            {/* Category Filter */}
            <div>
              <Label htmlFor="category">Category</Label>
              <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                <SelectTrigger>
                  <SelectValue placeholder="All Categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {categories.map((category) => (
                    <SelectItem key={category.id} value={category.name}>
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Price Range */}
            <div>
              <Label htmlFor="minPrice">Min Price</Label>
              <Input
                id="minPrice"
                type="number"
                placeholder="Min"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="maxPrice">Max Price</Label>
              <Input
                id="maxPrice"
                type="number"
                placeholder="Max"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
              />
            </div>
          </div>

          {/* Summary Info */}
          <div className="flex flex-wrap gap-4 text-sm text-gray-600">
            <span>Showing {summary?.productsOnPage || 0} of {summary?.totalAvailableProducts || 0} products</span>
            <span>•</span>
            <span>Total Stock: {(summary?.totalStock || 0).toLocaleString()}</span>
            <span>•</span>
            <span>Price Range: ₦{(summary?.priceRange?.min || 0).toLocaleString()} - ₦{(summary?.priceRange?.max || 0).toLocaleString()}</span>
          </div>
        </CardContent>
      </Card>

      {/* Products Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin" />
          <span className="ml-2">Loading products...</span>
        </div>
      ) : !Array.isArray(products) || products.length === 0 ? (
        <Card>
          <CardContent className="text-center py-12">
            <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-600">No Products Found</h3>
            <p className="text-gray-500">
              {!Array.isArray(products)
                ? "Error loading products. Please check the console for details."
                : "Try adjusting your search or filter criteria."
              }
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4 lg:gap-6">
          {products.map((product) => (
            <Card key={product.id} className="overflow-hidden hover:shadow-lg transition-shadow">
              <div className="aspect-square relative bg-gray-100 group">
                {/* Clickable Image for Image Viewer */}
                <div
                  className="w-full h-full cursor-pointer relative"
                  onClick={() => setViewingImage({ src: product.image || "/logo.png", alt: product.name })}
                >
                  <OptimizedImage
                    src={product.image}
                    alt={product.name}
                    className="w-full h-full object-cover transition-transform group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all duration-200 flex items-center justify-center">
                    <Eye className="h-8 w-8 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                </div>

                {/* Product Details Dialog */}
                <Dialog>
                  <DialogTrigger asChild>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-white/90 hover:bg-white"
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-4xl w-[95vw] sm:w-full max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                      <DialogTitle className="text-lg sm:text-xl">{product.name}</DialogTitle>
                    </DialogHeader>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                      <div className="space-y-4">
                        <div
                          className="cursor-pointer relative group"
                          onClick={() => setViewingImage({ src: product.image || "/logo.png", alt: product.name })}
                        >
                          <OptimizedImage
                            src={product.image}
                            alt={product.name}
                            className="w-full aspect-square object-cover rounded-lg transition-transform group-hover:scale-105"
                          />
                          <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all duration-200 flex items-center justify-center rounded-lg">
                            <Eye className="h-8 w-8 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                          </div>
                        </div>
                      </div>
                      <div className="space-y-3 sm:space-y-4">
                        <div>
                          <Badge variant="outline" className="mb-2">
                            {product.category.name}
                          </Badge>
                          <h3 className="text-xl sm:text-2xl font-bold">{product.name}</h3>
                        </div>
                        <div className="text-2xl sm:text-3xl font-bold text-green-600">₦{product.price.toLocaleString()}</div>

                        <div className="space-y-2">
                          <h4 className="font-semibold text-sm sm:text-base">Stock Information:</h4>
                          <div className="grid grid-cols-2 gap-2 sm:gap-4">
                            <div className="bg-blue-50 p-2 sm:p-3 rounded-lg">
                              <div className="text-xs sm:text-sm text-blue-600 font-medium">Total Stock</div>
                              <div className="text-lg sm:text-xl font-bold text-blue-800">{product.totalStock}</div>
                            </div>
                            <div className="bg-green-50 p-2 sm:p-3 rounded-lg">
                              <div className="text-xs sm:text-sm text-green-600 font-medium">Available</div>
                              <div className="text-lg sm:text-xl font-bold text-green-800">{product.availableStock}</div>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <h4 className="font-semibold text-sm sm:text-base">Description:</h4>
                          <p className="text-gray-600 text-sm sm:text-base">{product.description}</p>
                        </div>

                        <div className="space-y-2">
                          <h4 className="font-semibold text-sm sm:text-base">Warehouse:</h4>
                          <p className="text-gray-600 text-sm sm:text-base">{product.warehouse.name} - {product.warehouse.location}</p>
                        </div>

                        <Button
                          onClick={() => addToCart(product)}
                          className="w-full"
                          size="lg"
                          disabled={product.availableStock === 0}
                        >
                          <ShoppingCart className="h-4 w-4 mr-2" />
                          {product.availableStock === 0 ? 'Out of Stock' : 'Add to Cart'}
                        </Button>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
              <CardContent className="p-2 sm:p-4">
                <div className="space-y-1 sm:space-y-2">
                  <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-1">
                    <h3 className="font-semibold text-xs sm:text-sm line-clamp-2">{product.name}</h3>
                    <Badge variant="outline" className="text-xs self-start sm:ml-2">
                      {product.category.name}
                    </Badge>
                  </div>
                  <div className="text-sm sm:text-lg font-bold text-green-600">₦{product.price.toLocaleString()}</div>

                  <div className="flex justify-between text-xs text-gray-600">
                    <span className="hidden sm:inline">Stock: {product.totalStock}</span>
                    <span className={`font-medium ${
                      product.availableStock === 0 ? 'text-red-600' :
                      product.availableStock <= 5 ? 'text-orange-600' : 'text-green-600'
                    }`}>
                      {product.availableStock > 0 ? `${product.availableStock} left` : 'Out of stock'}
                    </span>
                  </div>

                  {product.availableStock === 0 && (
                    <Badge variant="destructive" className="text-xs">Out of Stock</Badge>
                  )}
                  {product.availableStock > 0 && product.availableStock <= 5 && (
                    <Badge variant="secondary" className="text-xs bg-orange-100 text-orange-800">Low Stock</Badge>
                  )}
                  {product.availableStock > 5 && (
                    <Badge variant="secondary" className="text-xs bg-green-100 text-green-800">In Stock</Badge>
                  )}

                  <Button
                    onClick={() => addToCart(product)}
                    className="w-full text-xs sm:text-sm"
                    size="sm"
                    disabled={product.availableStock === 0}
                  >
                    <ShoppingCart className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
                    <span className="hidden sm:inline">{product.availableStock === 0 ? 'Out of Stock' : 'Add to Cart'}</span>
                    <span className="sm:hidden">{product.availableStock === 0 ? 'Out' : 'Add'}</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Order Success Dialog */}
      <Dialog open={!!orderSuccess} onOpenChange={() => setOrderSuccess(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-green-600">
              <CheckCircle className="h-6 w-6" />
              Order Placed Successfully!
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="text-center">
              <div className="bg-green-50 p-4 rounded-lg mb-4">
                <Receipt className="h-12 w-12 text-green-600 mx-auto mb-2" />
                <p className="text-sm text-gray-600">Receipt ID: <strong>{orderSuccess?.receiptId}</strong></p>
                <p className="text-sm text-gray-600">Customer: <strong>{orderSuccess?.customerName}</strong></p>
                <p className="text-lg font-bold text-green-600">Total: ₦{orderSuccess?.totalAmount.toLocaleString()}</p>
              </div>
            </div>

            <div className="space-y-3">
              {/* Payment Warning */}
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                <div className="flex items-center gap-2 text-yellow-800">
                  <Clock className="h-4 w-4" />
                  <span className="text-sm font-medium">Payment Required</span>
                </div>
                <p className="text-xs text-yellow-700 mt-1">
                  Please complete payment within 15 minutes or your order will be automatically cancelled.
                </p>
              </div>

              <p className="text-sm text-gray-600 text-center">Share your receipt or download a copy:</p>

              <div className="grid grid-cols-2 gap-3">
                <Button
                  onClick={shareReceipt}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  <Share className="h-4 w-4 mr-2" />
                  Share Receipt
                </Button>

                {orderSuccess && (
                  <ReceiptGenerator
                    order={orderSuccess as any}
                    trigger={
                      <Button
                        variant="outline"
                        className="border-green-600 text-green-600 hover:bg-green-50"
                      >
                        <Download className="h-4 w-4 mr-2" />
                        Download PDF
                      </Button>
                    }
                  />
                )}
              </div>

              <Button
                onClick={() => setOrderSuccess(null)}
                variant="ghost"
                className="w-full"
              >
                Continue Shopping
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <Card>
          <CardContent className="py-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-600">Show:</span>
                <Select value={pageSize.toString()} onValueChange={(value) => setPageSize(Number(value))}>
                  <SelectTrigger className="w-20">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="10">10</SelectItem>
                    <SelectItem value="20">20</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                    <SelectItem value="100">100</SelectItem>
                  </SelectContent>
                </Select>
                <span className="text-sm text-gray-600">per page</span>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={!pagination.hasPrevious}
                >
                  Previous
                </Button>

                <span className="text-sm text-gray-600">
                  Page {pagination.page} of {pagination.totalPages}
                </span>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(prev => Math.min(pagination.totalPages, prev + 1))}
                  disabled={!pagination.hasNext}
                >
                  Next
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Mobile Sticky Cart Button */}
      <div className="fixed bottom-4 right-4 z-50 sm:hidden">
        <Dialog open={showOrderForm} onOpenChange={setShowOrderForm}>
          <DialogTrigger asChild>
            <Button
              className="relative bg-blue-600 hover:bg-blue-700 shadow-lg rounded-full w-16 h-16 p-0"
              disabled={cart.length === 0}
            >
              <ShoppingCart className="h-6 w-6" />
              {cartItemCount > 0 && (
                <Badge variant="destructive" className="absolute -top-2 -right-2 h-6 w-6 rounded-full p-0 flex items-center justify-center text-xs font-bold">
                  {cartItemCount}
                </Badge>
              )}
            </Button>
          </DialogTrigger>
        </Dialog>
      </div>

      {/* Mobile Cart Summary Bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t shadow-lg p-4 sm:hidden">
        <div className="flex items-center justify-between">
          <div className="text-sm text-gray-600">
            {summary?.totalAvailableProducts || 0} products available
          </div>
          <div className="text-lg font-bold text-green-600">
            Total: ₦{cartTotal.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Image Viewer Dialog */}
      <Dialog open={!!viewingImage} onOpenChange={() => setViewingImage(null)}>
        <DialogContent className="max-w-6xl w-[95vw] sm:w-full max-h-[95vh] p-2 sm:p-6">
          <DialogHeader>
            <DialogTitle className="text-lg sm:text-xl text-center">
              {viewingImage?.alt || "Product Image"}
            </DialogTitle>
          </DialogHeader>
          <div className="flex items-center justify-center p-2 sm:p-4">
            {viewingImage && (
              <OptimizedImage
                src={viewingImage.src}
                alt={viewingImage.alt}
                className="max-w-full max-h-[80vh] object-contain rounded-lg shadow-lg"
              />
            )}
          </div>
          <div className="flex justify-center mt-4">
            <Button
              onClick={() => setViewingImage(null)}
              variant="outline"
              className="px-6"
            >
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default ShopCollections

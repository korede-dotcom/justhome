"use client"

// import React, { useState, useEffect } from "react"
// import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
// import { Badge } from "@/components/ui/badge"
// import { Input } from "@/components/ui/input"
// import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
// import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
// import { Button } from "@/components/ui/button"
// import { Warehouse, Package, Search, TrendingUp, AlertTriangle, ChevronLeft, ChevronRight, Loader2 } from "lucide-react"
// import { toast } from "sonner"
// import { api, getAuthHeaders } from "@/lib/api"
// import type { Warehouse as WarehouseType, WarehouseProduct } from "@/pages/Dashboard"
// "use client"

import React, { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Warehouse, Package, Search, ChevronLeft, ChevronRight, Loader2, Eye, Send } from "lucide-react"
import { toast } from "sonner"
import { api, getAuthHeaders } from "@/lib/api"
import type { Warehouse as WarehouseType, WarehouseProduct } from "@/pages/Dashboard"

interface WarehouseProductsViewProps {
  warehouses: WarehouseType[]
  currentUser: any
}

const WarehouseProductsView = ({ warehouses, currentUser }: WarehouseProductsViewProps) => {
  // Warehouse selection state
  const [selectedWarehouse, setSelectedWarehouse] = useState<WarehouseType | null>(null)
  const [warehouseProducts, setWarehouseProducts] = useState<WarehouseProduct[]>([])
  const [loading, setLoading] = useState(false)
  
  // Search and pagination state
  const [searchTerm, setSearchTerm] = useState("")
  const [searchLocal, setSearchLocal] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const [totalProducts, setTotalProducts] = useState(0)
  const [totalPages, setTotalPages] = useState(1)

  // Warehouse search state
  const [warehouseSearchTerm, setWarehouseSearchTerm] = useState("")

  // Modal state for warehouse products
  const [showProductsModal, setShowProductsModal] = useState(false)

  // Product assignment modal state
  const [isAssignmentModalOpen, setIsAssignmentModalOpen] = useState(false)
  const [selectedProductForAssignment, setSelectedProductForAssignment] = useState<any>(null)
  const [shops, setShops] = useState<any[]>([])
  const [assignmentForm, setAssignmentForm] = useState({
    shopId: "",
    quantity: "",
    reason: ""
  })
  const [isSubmittingAssignment, setIsSubmittingAssignment] = useState(false)

  // Debounce search
  useEffect(() => {
    const handle = setTimeout(() => {
      if (searchTerm !== searchLocal) {
        setSearchTerm(searchLocal)
        setCurrentPage(1)
      }
    }, 400)
    return () => clearTimeout(handle)
  }, [searchLocal])

  // Reset page when search changes
  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm])

  // Fetch products when warehouse, page, or search changes
  useEffect(() => {
    if (selectedWarehouse) {
      fetchWarehouseProducts()
    }
  }, [selectedWarehouse, currentPage, pageSize, searchTerm])

  // Fetch shops when component mounts
  useEffect(() => {
    fetchShops()
  }, [])

  // Fetch shops for assignment
  const fetchShops = async () => {
    try {
      const response = await fetch(api.shops.list, {
        method: 'GET',
        headers: getAuthHeaders(),
      })

      if (response.ok) {
        const data = await response.json()
        if (data.status && data.data) {
          setShops(data.data)
        }
      }
    } catch (error) {
      console.error('Error fetching shops:', error)
    }
  }

  const fetchWarehouseProducts = async () => {
    if (!selectedWarehouse) return
    
    setLoading(true)
    try {
      // Build query parameters for pagination and search
      const params = new URLSearchParams({
        page: currentPage.toString(),
        size: pageSize.toString(),
        ...(searchTerm && { search: searchTerm })
      })

      const url = `${api.baseURL}/products/warehouse/${selectedWarehouse.id}?${params}`

      const res = await fetch(url, {
        method: "GET",
        headers: getAuthHeaders(),
      })

      if (!res.ok) {
        throw new Error("Failed to fetch warehouse products")
      }

      const json = await res.json()

      if (!json.status || !json.data) {
        throw new Error(json.message || "Invalid warehouse products data")
      }

      // Support multiple payload shapes
      const container = json.data
      const incoming = container.products || container.data || container.items || container

      // Handle both direct product arrays and nested product structures
      const parsedProducts = incoming.map((item: any) => {
        // If item has a 'product' property, it's a nested structure
        if (item.product) {
          return {
            ...item,
            product: {
              ...item.product,
              createdAt: item.product.createdAt ? new Date(item.product.createdAt) : new Date(),
            }
          }
        } else {
          // Direct product structure (like your API response)
          return {
            ...item,
            createdAt: item.createdAt ? new Date(item.createdAt) : new Date(),
            // Add default warehouse assignment properties if missing
            quantity: item.totalStock || 0,
            availableQuantity: item.availableStock || 0,
            reservedQuantity: (item.totalStock || 0) - (item.availableStock || 0),
            warehouseId: item.warehouseId || selectedWarehouse.id,
            productId: item.id
          }
        }
      })

      const total = container.total ?? container.count ?? incoming.length
      const pages = container.totalPages ?? Math.max(1, Math.ceil(total / pageSize))

      setWarehouseProducts(parsedProducts)
      setTotalProducts(total)
      setTotalPages(pages)
    } catch (error: any) {
      toast.error(error.message || "Error loading warehouse products")
    } finally {
      setLoading(false)
    }
  }

  const handleWarehouseSelect = (warehouse: WarehouseType) => {
    setSelectedWarehouse(warehouse)
    setShowProductsModal(true)
    setCurrentPage(1)
    setSearchTerm("")
    setSearchLocal("")
  }

  const handleAssignProduct = (product: WarehouseProduct) => {
    // Handle both direct product and nested product structures
    const productData = product.product || product
    const productName = productData.name || 'Unknown Product'

    // Set the selected product for assignment
    setSelectedProductForAssignment({
      id: productData.id || product.productId,
      name: productName,
      price: productData.price || 0,
      totalStock: productData.totalStock || product.quantity || 0,
      availableStock: productData.availableStock || product.availableQuantity || 0,
      warehouseId: product.warehouseId || selectedWarehouse.id,
      warehouseName: selectedWarehouse.name
    })

    // Open the assignment modal
    setIsAssignmentModalOpen(true)
  }

  // Handle assignment form submission
  const handleSubmitAssignment = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!selectedProductForAssignment || !assignmentForm.shopId || !assignmentForm.quantity) {
      toast.error("Please fill in all required fields")
      return
    }

    const quantity = parseInt(assignmentForm.quantity)
    if (quantity <= 0) {
      toast.error("Quantity must be greater than 0")
      return
    }

    if (quantity > selectedProductForAssignment.availableStock) {
      toast.error(`Quantity cannot exceed available stock (${selectedProductForAssignment.availableStock})`)
      return
    }

    // Check if user can directly assign (Admin/CEO) or needs to create request (WarehouseKeeper)
    const canDirectlyAssign = ["Admin", "CEO"].includes(currentUser.role)

    try {
      setIsSubmittingAssignment(true)

      if (canDirectlyAssign) {
        // Direct assignment for Admin/CEO
        const response = await fetch(`${api.baseURL}/product-assignments`, {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify({
            productId: selectedProductForAssignment.id,
            shopId: assignmentForm.shopId,
            warehouseId: selectedProductForAssignment.warehouseId,
            quantity: quantity,
            notes: assignmentForm.reason.trim() || "Direct assignment by admin"
          })
        })

        const data = await response.json()

        if (!response.ok || !data.success) {
          throw new Error(data.message || 'Failed to assign product')
        }

        toast.success("Product assigned to shop successfully!")

      } else {
        // Create assignment request for WarehouseKeeper
        if (!assignmentForm.reason.trim()) {
          toast.error("Reason is required for assignment requests")
          return
        }

        const response = await fetch(`${api.baseURL}/product-assignment-requests`, {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify({
            productId: selectedProductForAssignment.id,
            shopId: assignmentForm.shopId,
            warehouseId: selectedProductForAssignment.warehouseId,
            quantity: quantity,
            reason: assignmentForm.reason.trim()
          })
        })

        const data = await response.json()

        if (!response.ok || !data.success) {
          throw new Error(data.message || 'Failed to create assignment request')
        }

        toast.success("Assignment request created successfully. Awaiting admin approval.")
      }

      // Reset form and close modal
      setAssignmentForm({ shopId: "", quantity: "", reason: "" })
      setIsAssignmentModalOpen(false)
      setSelectedProductForAssignment(null)

      // Refresh warehouse products to show updated stock
      if (selectedWarehouse) {
        fetchWarehouseProducts()
      }

    } catch (error: any) {
      console.error('Error processing assignment:', error)
      toast.error(error.message || 'Failed to process assignment')
    } finally {
      setIsSubmittingAssignment(false)
    }
  }

  // Close assignment modal
  const handleCloseAssignmentModal = () => {
    setIsAssignmentModalOpen(false)
    setSelectedProductForAssignment(null)
    setAssignmentForm({ shopId: "", quantity: "", reason: "" })
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-xl font-bold text-gray-900">Warehouse Products</h3>
          <p className="text-gray-600">View and assign products from warehouses to shops</p>
        </div>
      </div>

      {/* Warehouse Search */}
      <Card>
        <CardContent className="p-4">
          <div className="flex gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Search warehouses by name or location..."
                value={warehouseSearchTerm}
                onChange={(e) => setWarehouseSearchTerm(e.target.value)}
                className="pl-10"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    // Search is already real-time, but this provides feedback
                    if (warehouseSearchTerm) {
                      toast.info(`Searching for "${warehouseSearchTerm}"`)
                    }
                  }
                }}
              />
            </div>
            <Button
              variant="outline"
              onClick={() => {
                if (warehouseSearchTerm) {
                  toast.info(`Searching for "${warehouseSearchTerm}"`)
                } else {
                  toast.info("Enter a search term to filter warehouses")
                }
              }}
              className="px-4"
            >
              <Search className="h-4 w-4 mr-2" />
              Search
            </Button>
            {warehouseSearchTerm && (
              <Button
                variant="ghost"
                onClick={() => {
                  setWarehouseSearchTerm("")
                  toast.info("Search cleared")
                }}
                className="px-4"
              >
                Clear
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Warehouses Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {(() => {
          const filteredWarehouses = warehouses
            .filter((w) => w.isActive)
            .filter((warehouse) => {
              if (!warehouseSearchTerm) return true
              return warehouse.name.toLowerCase().includes(warehouseSearchTerm.toLowerCase()) ||
                     warehouse.location.toLowerCase().includes(warehouseSearchTerm.toLowerCase())
            })

          if (filteredWarehouses.length === 0) {
            return (
              <div className="col-span-full text-center py-12 text-gray-500">
                <Warehouse className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p className="text-lg font-medium">
                  {warehouseSearchTerm ? "No warehouses found matching your search" : "No active warehouses available"}
                </p>
                {warehouseSearchTerm && (
                  <p className="text-sm">Try adjusting your search terms</p>
                )}
              </div>
            )
          }

          return filteredWarehouses.map((warehouse) => (
            <Card 
              key={warehouse.id} 
              className="cursor-pointer hover:shadow-lg transition-shadow"
              onClick={() => handleWarehouseSelect(warehouse)}
            >
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-100 rounded-lg">
                      <Warehouse className="h-6 w-6 text-blue-600" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-gray-900">{warehouse.name}</h4>
                      <p className="text-sm text-gray-600">{warehouse.location}</p>
                    </div>
                  </div>
                  <Button variant="ghost" size="sm">
                    <Eye className="h-4 w-4" />
                  </Button>
                </div>
                <div className="mt-4">
                  <p className="text-xs text-gray-500">{warehouse.description}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <Badge variant="outline" className="text-xs">
                      {warehouse.capacity ? `${warehouse.capacity} capacity` : 'No capacity set'}
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        })()}
      </div>

      {/* Products Modal */}
      <Dialog open={showProductsModal} onOpenChange={setShowProductsModal}>
        <DialogContent className="max-w-6xl max-h-[90vh] overflow-hidden">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Warehouse className="h-5 w-5" />
              {selectedWarehouse?.name} - Products ({totalProducts})
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            {/* Search and Filters */}
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex gap-2 flex-1">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                  <Input
                    placeholder="Search products..."
                    value={searchLocal}
                    onChange={(e) => setSearchLocal(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        setSearchTerm(searchLocal)
                        setCurrentPage(1)
                      }
                    }}
                    className="pl-10"
                  />
                </div>
                <Button
                  variant="outline"
                  onClick={() => {
                    setSearchTerm(searchLocal)
                    setCurrentPage(1)
                    if (searchLocal) {
                      toast.info(`Searching for "${searchLocal}"`)
                    }
                  }}
                  disabled={loading}
                  className="px-4"
                >
                  <Search className="h-4 w-4 mr-2" />
                  Search
                </Button>
                {searchTerm && (
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setSearchTerm("")
                      setSearchLocal("")
                      setCurrentPage(1)
                      toast.info("Search cleared")
                    }}
                    disabled={loading}
                    className="px-4"
                  >
                    Clear
                  </Button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-600">Rows per page:</span>
                <Select value={pageSize.toString()} onValueChange={(value) => {
                  setPageSize(parseInt(value))
                  setCurrentPage(1)
                }}>
                  <SelectTrigger className="w-20">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="10">10</SelectItem>
                    <SelectItem value="25">25</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                    <SelectItem value="100">100</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Products Table */}
            <div className="border rounded-lg overflow-hidden max-h-96 overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead>Total Stock</TableHead>
                    <TableHead>Available</TableHead>
                    <TableHead>Reserved</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8">
                        <div className="flex items-center justify-center">
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Loading products...
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : warehouseProducts.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-gray-500">
                        {searchTerm ? "No products found matching your search" : "No products found in this warehouse"}
                      </TableCell>
                    </TableRow>
                  ) : (
                    warehouseProducts.map((item) => {
                      // Handle both direct product structure and nested product structure
                      const product = item.product || item
                      const warehouseId = item.warehouseId || item.warehouse?.id || 'unknown'
                      const productId = item.productId || item.id || product.id

                      return (
                        <TableRow key={`${warehouseId}-${productId}`}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <img
                                src={product.image || "/logo.png"}
                                alt={product.name || 'Product'}
                                className="w-10 h-10 object-cover rounded"
                                onError={(e) => {
                                  e.currentTarget.onerror = null
                                  e.currentTarget.src = "/logo.png"
                                }}
                              />
                              <div>
                                <div className="font-medium">{product.name || 'Unknown Product'}</div>
                                <div className="text-sm text-gray-500">{product.description || 'No description'}</div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {typeof product.category === 'object'
                                ? product.category?.name || 'Uncategorized'
                                : product.category || 'Uncategorized'}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-medium text-green-600">
                            ₦{(product.price || 0).toLocaleString()}
                          </TableCell>
                          <TableCell className="font-medium">
                            {(item.quantity || product.totalStock || 0).toLocaleString()}
                          </TableCell>
                          <TableCell className="text-teal-600 font-medium">
                            {(item.availableQuantity || product.availableStock || 0).toLocaleString()}
                          </TableCell>
                          <TableCell className="text-orange-600 font-medium">
                            {(item.reservedQuantity || 0).toLocaleString()}
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleAssignProduct(item)}
                              disabled={(item.availableQuantity || product.availableStock || 0) === 0}
                            >
                              <Send className="h-4 w-4 mr-1" />
                              Assign
                            </Button>
                          </TableCell>
                        </TableRow>
                      )
                    })
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Pagination Controls */}
            {totalProducts > 0 && (
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
                <div className="text-sm text-gray-600">
                  Showing {((currentPage - 1) * pageSize) + 1} to {Math.min(currentPage * pageSize, totalProducts)} of {totalProducts} products
                </div>
                
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    disabled={currentPage === 1 || loading}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  
                  <div className="flex items-center gap-1">
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      let page
                      if (totalPages <= 5) {
                        page = i + 1
                      } else if (currentPage <= 3) {
                        page = i + 1
                      } else if (currentPage >= totalPages - 2) {
                        page = totalPages - 4 + i
                      } else {
                        page = currentPage - 2 + i
                      }
                      
                      if (page > 0 && page <= totalPages) {
                        return (
                          <Button
                            key={page}
                            variant={currentPage === page ? "default" : "outline"}
                            size="sm"
                            onClick={() => setCurrentPage(page)}
                            disabled={loading}
                            className="w-8 h-8 p-0"
                          >
                            {page}
                          </Button>
                        )
                      }
                      return null
                    })}
                  </div>
                  
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    disabled={currentPage === totalPages || loading}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Product Assignment Modal */}
      <Dialog open={isAssignmentModalOpen} onOpenChange={handleCloseAssignmentModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {["Admin", "CEO"].includes(currentUser.role)
                ? "Assign Product to Shop"
                : "Request Product Assignment"
              }
            </DialogTitle>
          </DialogHeader>

          {selectedProductForAssignment && (
            <form onSubmit={handleSubmitAssignment} className="space-y-4">
              {/* User Role Info */}
              {["Admin", "CEO"].includes(currentUser.role) ? (
                <div className="bg-green-50 p-3 rounded-lg border border-green-200">
                  <p className="text-sm text-green-800">
                    ✅ As an {currentUser.role}, you can directly assign products to shops.
                  </p>
                </div>
              ) : (
                <div className="bg-blue-50 p-3 rounded-lg border border-blue-200">
                  <p className="text-sm text-blue-800">
                    📋 As a {currentUser.role}, this will create an assignment request for admin approval.
                  </p>
                </div>
              )}

              {/* Product Info */}
              <div className="bg-gray-50 p-3 rounded-lg">
                <h4 className="font-medium text-gray-900">{selectedProductForAssignment.name}</h4>
                <p className="text-sm text-gray-600">Price: ₦{selectedProductForAssignment.price.toLocaleString()}</p>
                <p className="text-sm text-gray-600">
                  Available Stock: {selectedProductForAssignment.availableStock}/{selectedProductForAssignment.totalStock}
                </p>
                <p className="text-sm text-gray-600">Warehouse: {selectedProductForAssignment.warehouseName}</p>
              </div>

              {/* Shop Selection */}
              <div>
                <Label htmlFor="shopId">Shop *</Label>
                <Select
                  value={assignmentForm.shopId}
                  onValueChange={(value) => setAssignmentForm(prev => ({ ...prev, shopId: value }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select Shop" />
                  </SelectTrigger>
                  <SelectContent>
                    {shops.map((shop) => (
                      <SelectItem key={shop.id} value={shop.id}>
                        {shop.name} - {shop.location}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Quantity */}
              <div>
                <Label htmlFor="quantity">Quantity *</Label>
                <Input
                  id="quantity"
                  type="number"
                  min="1"
                  max={selectedProductForAssignment.availableStock}
                  value={assignmentForm.quantity}
                  onChange={(e) => setAssignmentForm(prev => ({ ...prev, quantity: e.target.value }))}
                  placeholder="Enter quantity to assign"
                />
                <p className="text-sm text-gray-500 mt-1">
                  Maximum: {selectedProductForAssignment.availableStock}
                </p>
              </div>

              {/* Reason - Required for WarehouseKeeper, Optional for Admin/CEO */}
              <div>
                <Label htmlFor="reason">
                  {["Admin", "CEO"].includes(currentUser.role)
                    ? "Notes (Optional)"
                    : "Reason for Assignment *"
                  }
                </Label>
                <Textarea
                  id="reason"
                  value={assignmentForm.reason}
                  onChange={(e) => setAssignmentForm(prev => ({ ...prev, reason: e.target.value }))}
                  placeholder={
                    ["Admin", "CEO"].includes(currentUser.role)
                      ? "Add any notes about this assignment..."
                      : "Explain why this assignment is needed..."
                  }
                  rows={3}
                />
              </div>

              {/* Submit Buttons */}
              <div className="flex gap-2 pt-4">
                <Button
                  type="submit"
                  disabled={
                    isSubmittingAssignment ||
                    !assignmentForm.shopId ||
                    !assignmentForm.quantity ||
                    (!["Admin", "CEO"].includes(currentUser.role) && !assignmentForm.reason)
                  }
                  className="flex-1"
                >
                  {isSubmittingAssignment ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      {["Admin", "CEO"].includes(currentUser.role) ? "Assigning..." : "Creating Request..."}
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4 mr-2" />
                      {["Admin", "CEO"].includes(currentUser.role) ? "Assign Product" : "Create Assignment Request"}
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCloseAssignmentModal}
                  disabled={isSubmittingAssignment}
                >
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default WarehouseProductsView
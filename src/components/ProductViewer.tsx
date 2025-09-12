"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Search, Eye, ShoppingCart, Package, ChevronLeft, ChevronRight, Loader2 } from "lucide-react"
import type { Product } from "@/pages/Dashboard"

interface ProductViewerProps {
  products: Product[]
  onAddToCart?: (product: Product) => void
  showAddToCart?: boolean
  title?: string
  // Server-side pagination props
  currentPage?: number
  totalPages?: number
  totalProducts?: number
  onPageChange?: (page: number) => void
  onPageSizeChange?: (size: number) => void
  pageSize?: number
}

const ProductViewer = ({
  products,
  onAddToCart,
  showAddToCart = false,
  title = "Product Catalog",
  // Server-side pagination props
  currentPage: serverCurrentPage,
  totalPages: serverTotalPages,
  totalProducts: serverTotalProducts,
  onPageChange,
  onPageSizeChange,
  pageSize: serverPageSize,
}: ProductViewerProps) => {
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedCategory, setSelectedCategory] = useState<string>("all")
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  
  // Use server-side pagination if provided, otherwise fall back to client-side
  const isServerSidePagination = !!onPageChange
  const currentPage = serverCurrentPage || 1
  const totalPages = serverTotalPages || 1
  const totalProducts = serverTotalProducts || 0
  const pageSize = serverPageSize || 12

  // Ensure products is an array
  const productsArray = Array.isArray(products) ? products : []

  // Get unique categories
  const categories = ["all", ...Array.from(new Set(productsArray.map((p) => p.category || 'Uncategorized')))]

  // For server-side pagination, we don't filter locally since the server handles it
  // For client-side pagination, we filter locally
  const filteredProducts = isServerSidePagination 
    ? productsArray 
    : productsArray.filter((product) => {
        const categoryName = product.category || 'Uncategorized'
        const matchesSearch =
          product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          categoryName.toLowerCase().includes(searchTerm.toLowerCase())

        const matchesCategory = selectedCategory === "all" || categoryName === selectedCategory

        return matchesSearch && matchesCategory
      })

  // Pagination logic
  const clientTotalPages = Math.ceil(filteredProducts.length / pageSize)
  const startIndex = (currentPage - 1) * pageSize
  const endIndex = startIndex + pageSize
  const currentProducts = isServerSidePagination ? filteredProducts : filteredProducts.slice(startIndex, endIndex)

  // Reset to first page when filters change (only for client-side)
  useEffect(() => {
    if (!isServerSidePagination && onPageChange) {
      onPageChange(1)
    }
  }, [searchTerm, selectedCategory, isServerSidePagination])

  const handlePageChange = (page: number) => {
    if (onPageChange) {
      onPageChange(Math.max(1, Math.min(page, totalPages)))
    }
  }

  const handleAddToCart = (product: Product) => {
    if (onAddToCart) {
      onAddToCart(product)
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            {title}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Search and Filter */}
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <Input
                  placeholder="Search products..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <div className="flex gap-2 flex-wrap">
              {categories.map((category) => (
                <Button
                  key={category}
                  variant={selectedCategory === category ? "default" : "outline"}
                  size="sm"
                  onClick={() => setSelectedCategory(category)}
                >
                  {category === "all" ? "All Categories" : category}
                </Button>
              ))}
            </div>
          </div>

          {/* Results Count */}
          <div className="text-sm text-gray-600">
            {isServerSidePagination 
              ? `Showing ${currentProducts.length} of ${totalProducts} products (Page ${currentPage} of ${totalPages})`
              : `Showing ${currentProducts.length} of ${filteredProducts.length} products (Page ${currentPage} of ${clientTotalPages})`
            }
          </div>
        </CardContent>
      </Card>

      {/* Product Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {currentProducts.map((product) => (
          <Card key={product.id} className="overflow-hidden hover:shadow-lg transition-shadow">
            <div className="aspect-square relative bg-gray-100">
              <img
                src={product.image || "/logo.png"}
                alt={product.name}
                className="w-full h-full object-cover"
                onError={(e) => {
                  e.currentTarget.onerror = null
                  e.currentTarget.src = "/logo.png"
                }}
              />
              <Dialog>
                <DialogTrigger asChild>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => setSelectedProduct(product)}
                  >
                    <Eye className="h-4 w-4" />
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-4xl">
                  <DialogHeader>
                    <DialogTitle className="text-xl">{product.name}</DialogTitle>
                  </DialogHeader>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                      <img
                        src={product.image || "/logo.png"}
                        alt={product.name}
                        className="w-full aspect-square object-cover rounded-lg"
                        onError={(e) => {
                          e.currentTarget.onerror = null
                          e.currentTarget.src = "/logo.png"
                        }}
                      />
                    </div>
                    <div className="space-y-4">
                      <div>
                        <Badge variant="outline" className="mb-2">
                          {typeof product.category === 'object'
                            ? product.category?.name || 'Uncategorized'
                            : product.category || 'Uncategorized'}
                        </Badge>
                        <h3 className="text-2xl font-bold">{product.name}</h3>
                      </div>
                      <div className="text-3xl font-bold text-green-600">₦{product.price.toLocaleString()}</div>

                      {/* Shop Stock Information */}
                      <div className="space-y-2">
                        <h4 className="font-semibold">Shop Stock Information:</h4>
                        <div className="grid grid-cols-3 gap-4">
                          <div className="bg-blue-50 p-3 rounded-lg">
                            <div className="text-sm text-blue-600 font-medium">Assigned</div>
                            <div className="text-xl font-bold text-blue-800">{product.assignedQuantity || 0}</div>
                          </div>
                          <div className="bg-purple-50 p-3 rounded-lg">
                            <div className="text-sm text-purple-600 font-medium">Sold</div>
                            <div className="text-xl font-bold text-purple-800">{product.shopSoldQuantity || 0}</div>
                          </div>
                          <div className="bg-green-50 p-3 rounded-lg">
                            <div className="text-sm text-green-600 font-medium">Available</div>
                            <div className="text-xl font-bold text-green-800">{Math.max(0, (product.assignedQuantity || 0) - (product.shopSoldQuantity || 0))}</div>
                          </div>
                        </div>
                        {((product.assignedQuantity || 0) - (product.shopSoldQuantity || 0)) <= 0 && (
                          <div className="bg-red-50 border border-red-200 p-3 rounded-lg">
                            <div className="text-red-800 font-medium">Out of Stock</div>
                            <div className="text-sm text-red-600">This product is currently unavailable in this shop</div>
                          </div>
                        )}
                        {((product.assignedQuantity || 0) - (product.shopSoldQuantity || 0)) > 0 && ((product.assignedQuantity || 0) - (product.shopSoldQuantity || 0)) <= 5 && (
                          <div className="bg-orange-50 border border-orange-200 p-3 rounded-lg">
                            <div className="text-orange-800 font-medium">Low Stock</div>
                            <div className="text-sm text-orange-600">Only {Math.max(0, (product.assignedQuantity || 0) - (product.shopSoldQuantity || 0))} items remaining in this shop</div>
                          </div>
                        )}
                      </div>

                      <div className="space-y-2">
                        <h4 className="font-semibold">Product Details:</h4>
                        <p className="text-gray-600">
                          High-quality {(typeof product.category === 'object'
                            ? product.category?.name || 'product'
                            : product.category || 'product').toLowerCase()} designed for modern homes.
                          Crafted with premium materials and attention to detail.
                        </p>
                      </div>
                      <div className="space-y-2">
                        <h4 className="font-semibold">Features:</h4>
                        <ul className="text-sm text-gray-600 space-y-1">
                          <li>• Premium quality materials</li>
                          <li>• Modern design</li>
                          <li>• Durable construction</li>
                          <li>• Easy maintenance</li>
                        </ul>
                      </div>
                      {showAddToCart && (
                        <Button
                          onClick={() => handleAddToCart(product)}
                          className="w-full"
                          size="lg"
                          disabled={((product.assignedQuantity || 0) - (product.shopSoldQuantity || 0)) <= 0}
                        >
                          <ShoppingCart className="h-4 w-4 mr-2" />
                          {((product.assignedQuantity || 0) - (product.shopSoldQuantity || 0)) <= 0 ? 'Out of Stock' : 'Add to Order'}
                        </Button>
                      )}
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
            <CardContent className="p-4">
              <div className="space-y-2">
                <div className="flex justify-between items-start">
                  <h3 className="font-semibold text-sm line-clamp-2">{product.name}</h3>
                  <Badge variant="outline" className="text-xs ml-2">
                    {typeof product.category === 'object'
                      ? product.category?.name || 'Uncategorized'
                      : product.category || 'Uncategorized'}
                  </Badge>
                </div>
                <div className="text-lg font-bold text-green-600">₦{product.price.toLocaleString()}</div>

                {/* Shop Stock Information */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-gray-600">
                    <span>Assigned: {product.assignedQuantity || 0}</span>
                    <span>Sold: {product.shopSoldQuantity || 0}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-600">Available:</span>
                    <span className={`font-medium ${
                      ((product.assignedQuantity || 0) - (product.shopSoldQuantity || 0)) <= 0 ? 'text-red-600' :
                      ((product.assignedQuantity || 0) - (product.shopSoldQuantity || 0)) <= 5 ? 'text-orange-600' : 'text-green-600'
                    }`}>
                      {Math.max(0, (product.assignedQuantity || 0) - (product.shopSoldQuantity || 0))}
                    </span>
                  </div>
                </div>

                {/* Stock Status Badge */}
                {((product.assignedQuantity || 0) - (product.shopSoldQuantity || 0)) <= 0 && (
                  <Badge variant="destructive" className="text-xs">Out of Stock</Badge>
                )}
                {((product.assignedQuantity || 0) - (product.shopSoldQuantity || 0)) > 0 && ((product.assignedQuantity || 0) - (product.shopSoldQuantity || 0)) <= 5 && (
                  <Badge variant="secondary" className="text-xs bg-orange-100 text-orange-800">Low Stock</Badge>
                )}
                {((product.assignedQuantity || 0) - (product.shopSoldQuantity || 0)) > 5 && (
                  <Badge variant="secondary" className="text-xs bg-green-100 text-green-800">In Stock</Badge>
                )}

                {showAddToCart && (
                  <Button
                    onClick={() => handleAddToCart(product)}
                    className="w-full"
                    size="sm"
                    disabled={((product.assignedQuantity || 0) - (product.shopSoldQuantity || 0)) <= 0}
                  >
                    <ShoppingCart className="h-4 w-4 mr-2" />
                    {((product.assignedQuantity || 0) - (product.shopSoldQuantity || 0)) <= 0 ? 'Out of Stock' : 'Add to Order'}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {filteredProducts.length === 0 && (
        <Card>
          <CardContent className="text-center py-12">
            <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-600">No Products Found</h3>
            <p className="text-gray-500">Try adjusting your search or filter criteria.</p>
          </CardContent>
        </Card>
      )}

      {/* Pagination Controls */}
      {(isServerSidePagination ? totalPages > 1 : clientTotalPages > 1) && (
        <Card>
          <CardContent className="py-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              {/* Page Size Selector */}
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-600">Show:</span>
                <Select 
                  value={pageSize.toString()} 
                  onValueChange={(value) => {
                    if (onPageSizeChange) {
                      onPageSizeChange(Number(value))
                    }
                  }}
                >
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

              {/* Pagination Info */}
              <div className="text-sm text-gray-600">
                {isServerSidePagination 
                  ? `Page ${currentPage} of ${totalPages} (${totalProducts} total products)`
                  : `Page ${currentPage} of ${clientTotalPages} (${filteredProducts.length} total products)`
                }
              </div>

              {/* Pagination Buttons */}
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(1)}
                  disabled={currentPage === 1}
                >
                  <ChevronLeft className="h-4 w-4 mr-1" />
                  First
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </Button>

                {/* Page Numbers */}
                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.min(5, isServerSidePagination ? totalPages : clientTotalPages) }, (_, i) => {
                    const maxPages = isServerSidePagination ? totalPages : clientTotalPages
                    let pageNum
                    if (maxPages <= 5) {
                      pageNum = i + 1
                    } else if (currentPage <= 3) {
                      pageNum = i + 1
                    } else if (currentPage >= maxPages - 2) {
                      pageNum = maxPages - 4 + i
                    } else {
                      pageNum = currentPage - 2 + i
                    }

                    return (
                      <Button
                        key={pageNum}
                        variant={currentPage === pageNum ? "default" : "outline"}
                        size="sm"
                        onClick={() => handlePageChange(pageNum)}
                        className="w-8 h-8 p-0"
                      >
                        {pageNum}
                      </Button>
                    )
                  })}
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === (isServerSidePagination ? totalPages : clientTotalPages)}
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(isServerSidePagination ? totalPages : clientTotalPages)}
                  disabled={currentPage === (isServerSidePagination ? totalPages : clientTotalPages)}
                >
                  Last
                  <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

export default ProductViewer

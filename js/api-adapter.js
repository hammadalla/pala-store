/*
  Product data.

  The shop was built against fakestoreapi.com, which now answers 403 behind a
  Cloudflare challenge, so the page never got past its loader. It reads from
  dummyjson.com instead, a public product API that answers, and this file maps
  the answers into the shape the components already read. No markup, styling or
  component code changes: the bundle asks for the same endpoints it always did.

    /products                  -> { products: [...] }  -> array of products
    /products/{id}             -> product object       -> product object
    /products/category/{name}  -> { products: [...] }  -> array of products

  Product shape the page reads: id, title, price, description, category, image,
  rating: { rate, count }.
*/
(function () {
  var API = 'https://dummyjson.com';
  var LEGACY = 'https://fakestoreapi.com';
  var FIELDS = 'title,price,description,category,thumbnail,rating,stock';
  var PAGE = 20;

  // The nav still names the four categories the shop shipped with. Point each
  // one at the closest real category in the new API.
  var CATEGORIES = {
    electronics: 'smartphones',
    jewelery: 'womens-jewellery',
    "men's clothing": 'mens-shirts',
    "women's clothing": 'womens-dresses'
  };

  function product(p) {
    return {
      id: p.id,
      title: p.title,
      price: p.price,
      description: p.description,
      category: p.category,
      image: p.thumbnail || (p.images && p.images[0]) || '',
      rating: { rate: p.rating, count: p.stock }
    };
  }

  function asList(body) {
    var items = body && body.products ? body.products : body;
    return (items || []).map(product);
  }

  // Returns the request to make and how to shape its answer, or null to leave
  // the request alone.
  function plan(url) {
    if (url.indexOf(LEGACY) === 0) url = API + url.slice(LEGACY.length);
    if (url.indexOf(API) !== 0) return null;

    var path = url.slice(API.length);
    var match;

    if ((match = path.match(/^\/products\/category\/([^?]+)/))) {
      var name = decodeURIComponent(match[1]).toLowerCase();
      var real = CATEGORIES[name] || name;
      return {
        url: API + '/products/category/' + encodeURIComponent(real) +
          '?limit=' + PAGE + '&select=' + FIELDS,
        list: true
      };
    }

    if (/^\/products\/\d+/.test(path)) {
      return { url: url, list: false };
    }

    if (/^\/products\/?(\?|$)/.test(path)) {
      return { url: API + '/products?limit=' + PAGE + '&select=' + FIELDS, list: true };
    }

    return null;
  }

  var open = XMLHttpRequest.prototype.open;
  var send = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function (method, url) {
    var request = plan(String(url));
    if (request) {
      this.__palaRequest = request;
      arguments[1] = request.url;
    }
    return open.apply(this, arguments);
  };

  XMLHttpRequest.prototype.send = function () {
    var xhr = this;
    var request = xhr.__palaRequest;

    if (request) {
      xhr.addEventListener('load', function () {
        if (xhr.status < 200 || xhr.status >= 300) return;
        var body;
        try {
          body = JSON.parse(xhr.responseText);
        } catch (error) {
          return;
        }
        var text = JSON.stringify(request.list ? asList(body) : product(body));
        Object.defineProperty(xhr, 'responseText', { configurable: true, get: function () { return text; } });
        Object.defineProperty(xhr, 'response', { configurable: true, get: function () { return text; } });
      });
    }

    return send.apply(this, arguments);
  };
})();
